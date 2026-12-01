using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Api.Hubs;
using TesisFlow.Api.Services;
using TesisFlow.Core.Servicos.Mensagens;
using TesisFlow.Core.Servicos.Usuarios;
using TesisFlow.Modelo.DTOs;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ChatController : ControllerBase
    {
        private const long TamanhoMaximoAudio = 10 * 1024 * 1024;
        private const long TamanhoMaximoImagem = 5 * 1024 * 1024;

        private static readonly HashSet<string> ExtensoesImagemPermitidas = new(StringComparer.OrdinalIgnoreCase)
        {
            ".jpg", ".jpeg", ".png", ".webp", ".gif"
        };

        private static readonly SemaphoreSlim TabelaReacoesLock = new(1, 1);
        private static volatile bool _tabelaReacoesGarantida;

        private readonly MensagemConsultar _consultar;
        private readonly MensagemSalvar _salvar;
        private readonly UsuarioConsultar _usuarioConsultar;
        private readonly IHubContext<ChatHub> _hubContext;
        private readonly CaminhosService _caminhos;
        private readonly ApplicationDbContextTesisFlow _db;

        public ChatController(MensagemConsultar consultar, MensagemSalvar salvar, UsuarioConsultar usuarioConsultar, IHubContext<ChatHub> hubContext, CaminhosService caminhos, ApplicationDbContextTesisFlow db)
        {
            _consultar = consultar;
            _salvar = salvar;
            _usuarioConsultar = usuarioConsultar;
            _hubContext = hubContext;
            _caminhos = caminhos;
            _db = db;
        }

        [HttpGet("grupo/{grupoId}/reacoes")]
        public async Task<IActionResult> ReacoesGrupo(int grupoId, [FromQuery] int usuarioId)
        {
            if (usuarioId != UsuarioAtual() || !await _consultar.UsuarioEhParticipanteAsync(grupoId, usuarioId)) return Forbid();
            await GarantirTabelaReacoesAsync();
            var rows = await _db.MensagemReacoes.AsNoTracking()
                .Where(r => r.Ativo && r.Mensagem.Ativo && r.Mensagem.GrupoId == grupoId)
                .Select(r => new ReacaoMensagemRow(r.MensagemId, r.Emoji, r.UsuarioId, r.Usuario.Nome))
                .ToListAsync();
            return Ok(AgruparReacoesPorMensagem(rows));
        }

        [HttpGet("conversas/{usuarioA}/{usuarioB}/reacoes")]
        public async Task<IActionResult> ReacoesConversa(int usuarioA, int usuarioB)
        {
            if (usuarioA != UsuarioAtual()) return Forbid();
            await GarantirTabelaReacoesAsync();
            var rows = await _db.MensagemReacoes.AsNoTracking()
                .Where(r => r.Ativo && r.Mensagem.Ativo && r.Mensagem.GrupoId == null &&
                    ((r.Mensagem.RemetenteId == usuarioA && r.Mensagem.DestinatarioId == usuarioB) ||
                     (r.Mensagem.RemetenteId == usuarioB && r.Mensagem.DestinatarioId == usuarioA)))
                .Select(r => new ReacaoMensagemRow(r.MensagemId, r.Emoji, r.UsuarioId, r.Usuario.Nome))
                .ToListAsync();
            return Ok(AgruparReacoesPorMensagem(rows));
        }

        [HttpPost("grupo/{grupoId}/mensagem/{mensagemId}/reacao")]
        public async Task<IActionResult> ReagirGrupo(int grupoId, int mensagemId, [FromBody] ReacaoMensagemDTO dto)
        {
            var usuarioId = UsuarioAtual();
            if (dto.UsuarioId != usuarioId || !await _consultar.UsuarioEhParticipanteAsync(grupoId, usuarioId)) return Forbid();
            var mensagem = await _db.Mensagens.FirstOrDefaultAsync(m => m.Id == mensagemId && m.GrupoId == grupoId && m.Ativo);
            if (mensagem == null) return NotFound();
            return await ProcessarReacaoMensagemAsync(mensagem, usuarioId, dto.Emoji);
        }

        [HttpPost("mensagem/{mensagemId}/reacao")]
        public async Task<IActionResult> ReagirMensagem(int mensagemId, [FromBody] ReacaoMensagemDTO dto)
        {
            var usuarioId = UsuarioAtual();
            if (dto.UsuarioId != usuarioId) return Forbid();
            var mensagem = await _db.Mensagens.FirstOrDefaultAsync(m => m.Id == mensagemId && m.Ativo);
            if (mensagem == null) return NotFound();

            if (mensagem.GrupoId.HasValue)
            {
                if (!await _consultar.UsuarioEhParticipanteAsync(mensagem.GrupoId.Value, usuarioId)) return Forbid();
            }
            else if (mensagem.RemetenteId != usuarioId && mensagem.DestinatarioId != usuarioId)
            {
                return Forbid();
            }

            return await ProcessarReacaoMensagemAsync(mensagem, usuarioId, dto.Emoji);
        }

        private async Task GarantirTabelaReacoesAsync()
        {
            if (_tabelaReacoesGarantida) return;
            await TabelaReacoesLock.WaitAsync();
            try
            {
                if (_tabelaReacoesGarantida) return;
                await _db.Database.ExecuteSqlRawAsync(
                    "CREATE TABLE IF NOT EXISTS `MensagemReacoes` (" +
                    "`Id` INT NOT NULL AUTO_INCREMENT, " +
                    "`MensagemId` INT NOT NULL, " +
                    "`UsuarioId` INT NOT NULL, " +
                    "`Emoji` VARCHAR(30) NOT NULL, " +
                    "`DataCriacao` DATETIME NOT NULL, " +
                    "`Ativo` TINYINT(1) NOT NULL DEFAULT 1, " +
                    "PRIMARY KEY (`Id`), " +
                    "UNIQUE INDEX `IX_MensagemReacoes_MensagemId_UsuarioId` (`MensagemId`, `UsuarioId`), " +
                    "INDEX `IX_MensagemReacoes_UsuarioId` (`UsuarioId`)" +
                    ") ENGINE=InnoDB");
                _tabelaReacoesGarantida = true;
            }
            finally
            {
                TabelaReacoesLock.Release();
            }
        }

        private async Task<IActionResult> ProcessarReacaoMensagemAsync(Mensagem mensagem, int usuarioId, string? emojiBruto)
        {
            var emoji = emojiBruto?.Trim();
            if (string.IsNullOrEmpty(emoji) || emoji.Length > 30) return BadRequest();
            var codigo = CodificarEmoji(emoji);
            if (codigo.Length > 30) return BadRequest();

            await GarantirTabelaReacoesAsync();

            var reacao = await _db.MensagemReacoes.FirstOrDefaultAsync(r => r.MensagemId == mensagem.Id && r.UsuarioId == usuarioId);
            if (reacao == null) _db.MensagemReacoes.Add(new MensagemReacao { MensagemId = mensagem.Id, UsuarioId = usuarioId, Emoji = codigo });
            else if (reacao.Ativo && (reacao.Emoji == codigo || DecodificarEmoji(reacao.Emoji) == emoji)) reacao.Ativo = false;
            else { reacao.Emoji = codigo; reacao.Ativo = true; }
            await _db.SaveChangesAsync();

            var rows = await _db.MensagemReacoes.AsNoTracking()
                .Where(r => r.MensagemId == mensagem.Id && r.Ativo)
                .Select(r => new ReacaoMensagemRow(r.MensagemId, r.Emoji, r.UsuarioId, r.Usuario.Nome))
                .ToListAsync();
            var reacoes = AgruparReacoes(rows);

            List<int> destinatarios;
            if (mensagem.GrupoId.HasValue)
            {
                destinatarios = await _db.GrupoChatParticipantes.AsNoTracking()
                    .Where(p => p.GrupoId == mensagem.GrupoId.Value && p.Ativo)
                    .Select(p => p.UsuarioId)
                    .Distinct()
                    .ToListAsync();
            }
            else
            {
                destinatarios = new List<int> { mensagem.RemetenteId };
                if (mensagem.DestinatarioId.HasValue && mensagem.DestinatarioId.Value != mensagem.RemetenteId)
                    destinatarios.Add(mensagem.DestinatarioId.Value);
            }

            foreach (var id in destinatarios)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ReacaoMensagem", mensagem.Id, reacoes);

            return Ok(reacoes);
        }

        private static readonly Dictionary<string, string> EmojiParaCodigo = new(StringComparer.Ordinal)
        {
            ["👍"] = ":like:",
            ["❤️"] = ":heart:",
            ["❤"] = ":heart:",
            ["😄"] = ":laugh:",
            ["🎉"] = ":party:",
            ["😮"] = ":wow:",
            ["😢"] = ":sad:",
        };

        private static readonly Dictionary<string, string> CodigoParaEmoji = new(StringComparer.Ordinal)
        {
            [":like:"] = "👍",
            [":heart:"] = "❤️",
            [":laugh:"] = "😄",
            [":party:"] = "🎉",
            [":wow:"] = "😮",
            [":sad:"] = "😢",
        };

        private static string CodificarEmoji(string emoji)
        {
            if (EmojiParaCodigo.TryGetValue(emoji, out var codigo)) return codigo;
            var sb = new System.Text.StringBuilder();
            for (var i = 0; i < emoji.Length; i++)
            {
                if (char.IsSurrogatePair(emoji, i))
                {
                    sb.Append($"U+{char.ConvertToUtf32(emoji, i):X};");
                    i++;
                }
                else if (emoji[i] > 127)
                {
                    sb.Append($"U+{(int)emoji[i]:X};");
                }
                else
                {
                    sb.Append(emoji[i]);
                }
            }
            return sb.ToString();
        }

        private static string DecodificarEmoji(string valor)
        {
            if (CodigoParaEmoji.TryGetValue(valor, out var emoji)) return emoji;
            if (!valor.Contains("U+", StringComparison.Ordinal)) return valor;
            return System.Text.RegularExpressions.Regex.Replace(
                valor,
                @"U\+([0-9A-Fa-f]+);?",
                m => char.ConvertFromUtf32(int.Parse(m.Groups[1].Value, System.Globalization.NumberStyles.HexNumber)));
        }

        private sealed record ReacaoMensagemRow(int MensagemId, string Emoji, int UsuarioId, string Nome);

        private static Dictionary<int, List<ReacaoDTO>> AgruparReacoesPorMensagem(IEnumerable<ReacaoMensagemRow> rows) =>
            rows.GroupBy(r => r.MensagemId).ToDictionary(g => g.Key, g => AgruparReacoes(g));

        private static List<ReacaoDTO> AgruparReacoes(IEnumerable<ReacaoMensagemRow> rows) =>
            rows.GroupBy(r => DecodificarEmoji(r.Emoji)).Select(e => new ReacaoDTO
            {
                Emoji = e.Key,
                Quantidade = e.Count(),
                Usuarios = e.Select(u => new ReacaoUsuarioDTO { UsuarioId = u.UsuarioId, UsuarioNome = u.Nome }).ToList()
            }).ToList();

        [HttpGet("conversas/{usuarioId}")]
        public async Task<IActionResult> GetContatos(int usuarioId)
        {
            if (usuarioId != UsuarioAtual()) return Forbid();

            var contatos = await _consultar.ObterContatosAsync(usuarioId);
            return Ok(contatos.OrderByDescending(c => c.UltimaData));
        }

        [HttpGet("conversas/{usuarioA}/{usuarioB}")]
        public async Task<IActionResult> GetHistorico(int usuarioA, int usuarioB, [FromQuery] int? antesId = null, [FromQuery] int limite = 50)
        {
            if (usuarioA != UsuarioAtual()) return Forbid();

            var mensagens = await _consultar.ObterConversaAsync(usuarioA, usuarioB, antesId, limite);
            return Ok(mensagens);
        }

        [HttpGet("buscar/{usuarioId}")]
        public async Task<IActionResult> Buscar(int usuarioId, [FromQuery] string termo, [FromQuery] int? contatoId = null)
        {
            if (usuarioId != UsuarioAtual()) return Forbid();
            if (string.IsNullOrWhiteSpace(termo) || termo.Trim().Length < 2)
                return Ok(new List<MensagemBuscaDTO>());

            var resultados = await _consultar.BuscarAsync(usuarioId, termo.Trim(), contatoId);
            return Ok(resultados);
        }

        [HttpPost]
        public async Task<IActionResult> Post([FromBody] MensagemSalvarDTO dto)
        {
            if (dto.RemetenteId != UsuarioAtual()) return Forbid();

            var mensagem = await _salvar.EnviarAsync(dto.Texto, dto.RemetenteId, dto.DestinatarioId, dto.MensagemRespondidaId, dto.Vinculo);
            var mensagemDto = await MontarDtoAsync(mensagem);

            await _hubContext.Clients.Group($"user_{dto.DestinatarioId}").SendAsync("ReceberMensagem", mensagemDto);
            await _hubContext.Clients.Group($"user_{dto.RemetenteId}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        [HttpPost("audio")]
        [RequestSizeLimit(TamanhoMaximoAudio)]
        public async Task<IActionResult> PostAudio([FromForm] IFormFile? audio, [FromForm] int remetenteId, [FromForm] int destinatarioId, [FromForm] int duracao, [FromForm] int? mensagemRespondidaId)
        {
            if (remetenteId != UsuarioAtual()) return Forbid();
            if (audio == null || audio.Length == 0)
                return BadRequest(new { mensagem = "Áudio inválido." });

            if (audio.Length > TamanhoMaximoAudio)
                return BadRequest(new { mensagem = "O áudio deve ter no máximo 10MB." });

            if (!audio.ContentType.StartsWith("audio/", StringComparison.OrdinalIgnoreCase))
                return BadRequest(new { mensagem = "Formato de áudio não suportado." });

            if (duracao < 1) duracao = 1;

            var diretorio = Path.Combine(_caminhos.UploadsBasePath, "chat");
            Directory.CreateDirectory(diretorio);

            var nomeArquivo = $"{remetenteId}_{Guid.NewGuid():N}.webm";
            var caminho = Path.Combine(diretorio, nomeArquivo);

            using (var stream = new FileStream(caminho, FileMode.Create))
            {
                await audio.CopyToAsync(stream);
            }

            var mensagem = await _salvar.EnviarAudioAsync(remetenteId, destinatarioId, $"/api/Chat/audio?f={nomeArquivo}", duracao, mensagemRespondidaId);
            var mensagemDto = await MontarDtoAsync(mensagem);

            await _hubContext.Clients.Group($"user_{destinatarioId}").SendAsync("ReceberMensagem", mensagemDto);
            await _hubContext.Clients.Group($"user_{remetenteId}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        [HttpGet("grupos/{usuarioId}")]
        public async Task<IActionResult> GetGrupos(int usuarioId)
        {
            if (usuarioId != UsuarioAtual()) return Forbid();

            var grupos = await _consultar.ObterGruposAsync(usuarioId);
            return Ok(grupos);
        }

        [HttpGet("grupo/{usuarioId}/{grupoId}")]
        public async Task<IActionResult> GetConversaGrupo(int usuarioId, int grupoId, [FromQuery] int? antesId = null, [FromQuery] int limite = 50)
        {
            if (usuarioId != UsuarioAtual()) return Forbid();

            var mensagens = await _consultar.ObterConversaGrupoAsync(usuarioId, grupoId, antesId, limite);
            return Ok(mensagens);
        }

        [HttpPost("grupo")]
        public async Task<IActionResult> PostGrupo([FromBody] GrupoCriarDTO dto)
        {
            if (dto.RemetenteId != UsuarioAtual()) return Forbid();

            var ids = dto.ParticipanteIds.Where(id => id != dto.RemetenteId).Distinct().ToList();

            var grupo = await _salvar.CriarGrupoAsync(dto.RemetenteId, dto.Nome, ids);
            var todos = new List<int> { dto.RemetenteId };
            todos.AddRange(ids);

            Mensagem? mensagem = null;
            if (!string.IsNullOrWhiteSpace(dto.Texto))
            {
                mensagem = await _salvar.EnviarGrupoAsync(dto.RemetenteId, grupo.Id, dto.Texto);
            }

            var grupoDto = await MontarGrupoDtoAsync(grupo, todos, mensagem);

            foreach (var id in todos)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ReceberGrupo", grupoDto);

            if (mensagem != null)
            {
                var mensagemDto = await _consultar.ObterDtoAsync(mensagem.Id);
                foreach (var id in todos)
                    await _hubContext.Clients.Group($"user_{id}").SendAsync("ReceberMensagem", mensagemDto);
            }

            return Ok(new { grupo = grupoDto, mensagemId = mensagem?.Id });
        }

        [HttpPost("grupo/{grupoId}/mensagem")]
        public async Task<IActionResult> PostMensagemGrupo(int grupoId, [FromBody] GrupoEnviarDTO dto)
        {
            if (dto.RemetenteId != UsuarioAtual()) return Forbid();

            var grupo = await _salvar.ObterGrupoAsync(grupoId);
            if (grupo == null || !grupo.Participantes.Any(p => p.Ativo && p.UsuarioId == dto.RemetenteId))
                return Forbid();

            var mensagem = await _salvar.EnviarGrupoAsync(dto.RemetenteId, grupoId, dto.Texto, dto.MensagemRespondidaId, dto.Vinculo);
            var mensagemDto = await _consultar.ObterDtoParaGrupoAsync(mensagem.Id, grupo);

            var ids = grupo.Participantes.Where(p => p.Ativo).Select(p => p.UsuarioId).ToList();

            foreach (var id in ids)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        [HttpPost("grupo/{grupoId}/audio")]
        [RequestSizeLimit(TamanhoMaximoAudio)]
        public async Task<IActionResult> PostAudioGrupo(int grupoId, [FromForm] IFormFile? audio, [FromForm] int remetenteId, [FromForm] int duracao, [FromForm] int? mensagemRespondidaId)
        {
            if (remetenteId != UsuarioAtual()) return Forbid();
            if (!await _consultar.UsuarioEhParticipanteAsync(grupoId, remetenteId))
                return Forbid();

            if (audio == null || audio.Length == 0)
                return BadRequest(new { mensagem = "Áudio inválido." });

            if (audio.Length > TamanhoMaximoAudio)
                return BadRequest(new { mensagem = "O áudio deve ter no máximo 10MB." });

            if (!audio.ContentType.StartsWith("audio/", StringComparison.OrdinalIgnoreCase))
                return BadRequest(new { mensagem = "Formato de áudio não suportado." });

            if (duracao < 1) duracao = 1;

            var diretorio = Path.Combine(_caminhos.UploadsBasePath, "chat");
            Directory.CreateDirectory(diretorio);

            var nomeArquivo = $"{remetenteId}_{Guid.NewGuid():N}.webm";
            var caminho = Path.Combine(diretorio, nomeArquivo);

            using (var stream = new FileStream(caminho, FileMode.Create))
            {
                await audio.CopyToAsync(stream);
            }

            var grupo = await _salvar.ObterGrupoAsync(grupoId);
            var mensagem = await _salvar.EnviarAudioGrupoAsync(remetenteId, grupoId, $"/api/Chat/audio?f={nomeArquivo}", duracao, mensagemRespondidaId);
            var mensagemDto = await _consultar.ObterDtoParaGrupoAsync(mensagem.Id, grupo!);
            var ids = grupo?.Participantes.Where(p => p.Ativo).Select(p => p.UsuarioId).ToList() ?? new List<int>();

            foreach (var id in ids)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        [HttpPost("grupo/{grupoId}/imagem")]
        [RequestSizeLimit(TamanhoMaximoImagem)]
        public async Task<IActionResult> PostImagemGrupo(int grupoId, [FromForm] IFormFile? arquivo, [FromForm] int remetenteId)
        {
            if (remetenteId != UsuarioAtual()) return Forbid();
            if (!await _consultar.UsuarioEhParticipanteAsync(grupoId, remetenteId))
                return Forbid();

            if (arquivo == null || arquivo.Length == 0)
                return BadRequest(new { mensagem = "Imagem inválida." });

            if (arquivo.Length > TamanhoMaximoImagem)
                return BadRequest(new { mensagem = "A imagem deve ter no máximo 5MB." });

            var extensao = Path.GetExtension(arquivo.FileName);
            if (!arquivo.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase) ||
                !ExtensoesImagemPermitidas.Contains(extensao))
                return BadRequest(new { mensagem = "Formato de imagem não suportado." });

            var diretorio = Path.Combine(_caminhos.UploadsBasePath, "chat");
            Directory.CreateDirectory(diretorio);

            var nomeArquivo = $"{remetenteId}_{Guid.NewGuid():N}{extensao}";
            var caminho = Path.Combine(diretorio, nomeArquivo);

            using (var stream = new FileStream(caminho, FileMode.Create))
            {
                await arquivo.CopyToAsync(stream);
            }

            var mensagem = await _salvar.EnviarImagemGrupoAsync(remetenteId, grupoId, $"/api/Chat/imagem?f={nomeArquivo}", arquivo.FileName);
            var mensagemDto = await _consultar.ObterDtoAsync(mensagem.Id);

            var grupo = await _salvar.ObterGrupoAsync(grupoId);
            var ids = grupo?.Participantes.Where(p => p.Ativo).Select(p => p.UsuarioId).ToList() ?? new List<int>();

            foreach (var id in ids)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        [HttpPut("grupo/lidas/{grupoId}/{usuarioId}")]
        public async Task<IActionResult> MarcarGrupoLidas(int grupoId, int usuarioId)
        {
            if (usuarioId != UsuarioAtual() || !await _consultar.UsuarioEhParticipanteAsync(grupoId, usuarioId)) return Forbid();
            var ids = await _salvar.MarcarGrupoLidasAsync(grupoId, usuarioId);
            if (ids.Count > 0)
            {
                var grupo = await _salvar.ObterGrupoAsync(grupoId);
                var participantes = grupo?.Participantes.Select(p => p.UsuarioId).ToList() ?? new List<int>();

                foreach (var id in participantes.Where(p => p != usuarioId))
                    await _hubContext.Clients.Group($"user_{id}").SendAsync("MensagensGrupoLidas", grupoId, usuarioId);
            }

            return Ok();
        }

        [HttpGet("grupo/{grupoId}/ultima-nao-lida")]
        public async Task<IActionResult> UltimaMensagemGrupoNaoLida(int grupoId, [FromQuery] bool mencao = false)
        {
            var usuarioId = UsuarioAtual();
            if (!await _consultar.UsuarioEhParticipanteAsync(grupoId, usuarioId)) return Forbid();

            if (mencao)
            {
                var nome = await _db.Usuarios.AsNoTracking()
                    .Where(u => u.Id == usuarioId)
                    .Select(u => u.Nome)
                    .FirstOrDefaultAsync();
                if (!string.IsNullOrWhiteSpace(nome))
                {
                    var nomeTrim = nome.Trim();
                    var candidatas = await _db.Mensagens.AsNoTracking()
                        .Where(m => m.Ativo && m.GrupoId == grupoId && m.RemetenteId != usuarioId
                            && m.Texto != null && m.Texto.Contains("@" + nomeTrim)
                            && !_db.MensagemLeituras.Any(l => l.MensagemId == m.Id && l.UsuarioId == usuarioId))
                        .OrderBy(m => m.DataCriacao)
                        .Select(m => new { m.Id, m.Texto })
                        .ToListAsync();
                    var regex = new System.Text.RegularExpressions.Regex(
                        $@"@{System.Text.RegularExpressions.Regex.Escape(nomeTrim)}(?=\s|$|[.,!?;:)])",
                        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    var mencaoId = candidatas.FirstOrDefault(c => c.Texto != null && regex.IsMatch(c.Texto))?.Id;
                    if (mencaoId.HasValue)
                        return Ok(new { mensagemId = (int?)mencaoId.Value });
                }
            }

            var mensagemId = await _db.Mensagens.AsNoTracking()
                .Where(m => m.Ativo && m.GrupoId == grupoId && m.RemetenteId != usuarioId
                    && !_db.MensagemLeituras.Any(l => l.MensagemId == m.Id && l.UsuarioId == usuarioId))
                .OrderByDescending(m => m.DataCriacao)
                .Select(m => (int?)m.Id)
                .FirstOrDefaultAsync();
            return Ok(new { mensagemId });
        }

        [HttpDelete("grupo/{grupoId}/participante/{usuarioId}")]
        public async Task<IActionResult> RemoverParticipante(int grupoId, int usuarioId, [FromQuery] int solicitanteId)
        {
            if (solicitanteId != UsuarioAtual()) return Forbid();

            var grupo = await _salvar.ObterGrupoAsync(grupoId);
            if (grupo == null) return NotFound();

            if (grupo.CriadorId != solicitanteId)
                return Forbid();

            if (usuarioId == grupo.CriadorId)
                return BadRequest(new { mensagem = "Não é possível remover o criador do grupo." });

            if (!await _consultar.UsuarioEhParticipanteAsync(grupoId, usuarioId))
                return NotFound();

            var removido = await _salvar.RemoverParticipanteAsync(grupoId, usuarioId);
            if (!removido) return NotFound();

            var ids = grupo.Participantes
                .Where(p => p.Ativo && p.UsuarioId != usuarioId)
                .Select(p => p.UsuarioId)
                .Append(usuarioId)
                .Distinct()
                .ToList();

            foreach (var id in ids)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ParticipanteRemovido", grupoId, usuarioId);

            return Ok();
        }

        [HttpPost("grupo/{grupoId}/participante")]
        public async Task<IActionResult> AdicionarParticipante(int grupoId, [FromBody] GrupoAdicionarParticipanteDTO dto)
        {
            if (dto.SolicitanteId != UsuarioAtual()) return Forbid();

            var grupo = await _salvar.ObterGrupoAsync(grupoId);
            if (grupo == null) return NotFound();

            if (grupo.CriadorId != dto.SolicitanteId)
                return Forbid();

            var adicionado = await _salvar.AdicionarParticipanteAsync(grupoId, dto.UsuarioId);
            if (!adicionado)
                return BadRequest(new { mensagem = "O usuário já é participante do grupo." });

            var novo = await _usuarioConsultar.ObterPorIdAsync(dto.UsuarioId);

            var ids = grupo.Participantes
                .Where(p => p.Ativo && p.UsuarioId != dto.UsuarioId)
                .Select(p => p.UsuarioId)
                .ToList();

            foreach (var id in ids)
                await _hubContext.Clients.Group($"user_{id}").SendAsync("ParticipanteAdicionado", grupoId,
                    new GrupoParticipanteDTO { UsuarioId = dto.UsuarioId, Nome = novo?.Nome ?? "", Foto = novo?.Foto });

            var grupoDto = await _consultar.ObterGrupoDtoAsync(grupoId);
            if (grupoDto != null)
                await _hubContext.Clients.Group($"user_{dto.UsuarioId}").SendAsync("ReceberGrupo", grupoDto);

            return Ok();
        }

        [HttpPost("imagem")]
        [RequestSizeLimit(TamanhoMaximoImagem)]
        public async Task<IActionResult> PostImagem([FromForm] IFormFile? arquivo, [FromForm] int remetenteId, [FromForm] int destinatarioId, [FromForm] int? mensagemRespondidaId)
        {
            if (remetenteId != UsuarioAtual()) return Forbid();
            if (arquivo == null || arquivo.Length == 0)
                return BadRequest(new { mensagem = "Imagem inválida." });

            if (arquivo.Length > TamanhoMaximoImagem)
                return BadRequest(new { mensagem = "A imagem deve ter no máximo 5MB." });

            var extensao = Path.GetExtension(arquivo.FileName);
            if (!arquivo.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase) ||
                !ExtensoesImagemPermitidas.Contains(extensao))
                return BadRequest(new { mensagem = "Formato de imagem não suportado." });

            var diretorio = Path.Combine(_caminhos.UploadsBasePath, "chat");
            Directory.CreateDirectory(diretorio);

            var nomeArquivo = $"{remetenteId}_{Guid.NewGuid():N}{extensao}";
            var caminho = Path.Combine(diretorio, nomeArquivo);

            using (var stream = new FileStream(caminho, FileMode.Create))
            {
                await arquivo.CopyToAsync(stream);
            }

            var mensagem = await _salvar.EnviarImagemAsync(remetenteId, destinatarioId, $"/api/Chat/imagem?f={nomeArquivo}", arquivo.FileName, mensagemRespondidaId);
            var mensagemDto = await MontarDtoAsync(mensagem);

            await _hubContext.Clients.Group($"user_{destinatarioId}").SendAsync("ReceberMensagem", mensagemDto);
            await _hubContext.Clients.Group($"user_{remetenteId}").SendAsync("ReceberMensagem", mensagemDto);

            return Ok(mensagemDto);
        }

        private async Task<MensagemDTO> MontarDtoAsync(Mensagem mensagem)
        {
            var ids = new List<int> { mensagem.RemetenteId };
            if (mensagem.DestinatarioId.HasValue) ids.Add(mensagem.DestinatarioId.Value);

            var usuarios = await _usuarioConsultar.ObterVariosAsync(ids);
            usuarios.TryGetValue(mensagem.RemetenteId, out var remetente);
            UsuarioDTO? destinatario = null;
            if (mensagem.DestinatarioId.HasValue)
                usuarios.TryGetValue(mensagem.DestinatarioId.Value, out destinatario);

            MensagemRespostaDTO? resposta = null;
            if (mensagem.MensagemRespondidaId.HasValue)
            {
                var respondida = await _consultar.ObterPorIdAsync(mensagem.MensagemRespondidaId.Value);
                if (respondida != null)
                {
                    resposta = new MensagemRespostaDTO
                    {
                        Id = respondida.Id,
                        Texto = respondida.Texto,
                        Audio = respondida.Audio,
                        Imagem = respondida.Imagem,
                        RemetenteNome = respondida.RemetenteNome,
                    };
                }
            }

            return new MensagemDTO
            {
                Id = mensagem.Id,
                RemetenteId = mensagem.RemetenteId,
                RemetenteNome = remetente?.Nome ?? "",
                RemetenteFoto = remetente?.Foto,
                DestinatarioId = mensagem.DestinatarioId,
                DestinatarioNome = destinatario?.Nome ?? "",
                DestinatarioFoto = destinatario?.Foto,
                Texto = mensagem.Texto,
                Lida = mensagem.Lida,
                Entregue = mensagem.Entregue,
                DataCriacao = mensagem.DataCriacao.Kind == DateTimeKind.Utc
                    ? mensagem.DataCriacao
                    : DateTime.SpecifyKind(mensagem.DataCriacao, DateTimeKind.Utc),
                Audio = mensagem.Audio,
                AudioDuracao = mensagem.AudioDuracao,
                Imagem = mensagem.Imagem,
                ImagemNome = mensagem.ImagemNome,
                MensagemRespondidaId = mensagem.MensagemRespondidaId,
                MensagemRespondida = resposta,
                Vinculo = string.IsNullOrEmpty(mensagem.VinculoTipo) ? null : new VinculoDTO
                {
                    Tipo = mensagem.VinculoTipo!,
                    Id = mensagem.VinculoId ?? 0,
                    Titulo = mensagem.VinculoTitulo ?? "",
                    Subtitulo = mensagem.VinculoSubtitulo ?? "",
                    Link = mensagem.VinculoLink ?? "",
                    Icone = mensagem.VinculoIcone ?? "",
                },
            };
        }

        private async Task<GrupoChatDTO> MontarGrupoDtoAsync(GrupoChat grupo, IEnumerable<int> ids, Mensagem? ultima)
        {
            var participantes = new List<GrupoParticipanteDTO>();
            foreach (var id in ids)
            {
                var u = await _usuarioConsultar.ObterPorIdAsync(id);
                participantes.Add(new GrupoParticipanteDTO
                {
                    UsuarioId = id,
                    Nome = u?.Nome ?? "",
                    Foto = u?.Foto,
                });
            }

            return new GrupoChatDTO
            {
                GrupoId = grupo.Id,
                CriadorId = grupo.CriadorId,
                Nome = grupo.Nome,
                UltimaMensagem = ultima == null ? string.Empty : Resumo(ultima),
                UltimaData = ultima?.DataCriacao ?? grupo.DataCriacao,
                NaoLidas = 0,
                Participantes = participantes,
            };
        }

        private static string Resumo(Mensagem m) =>
            !string.IsNullOrEmpty(m.Audio) ? "[Áudio]" :
            !string.IsNullOrEmpty(m.Imagem) ? "[Imagem]" :
            !string.IsNullOrEmpty(m.VinculoTipo) ? "[Tarefa]" :
            m.Texto;

        [HttpGet("audio")]
        public IActionResult ObterAudio([FromQuery] string? f)
        {
            if (string.IsNullOrWhiteSpace(f))
                return NotFound();

            var nomeArquivo = Path.GetFileName(f);
            var caminho = Path.Combine(_caminhos.UploadsBasePath, "chat", nomeArquivo);

            if (!System.IO.File.Exists(caminho)) return NotFound();
            return PhysicalFile(caminho, "audio/webm");
        }

        [HttpGet("imagem")]
        public IActionResult ObterImagem([FromQuery] string? f, [FromQuery] string? download)
        {
            if (string.IsNullOrWhiteSpace(f))
                return NotFound();

            var nomeArquivo = Path.GetFileName(f);
            var caminho = Path.Combine(_caminhos.UploadsBasePath, "chat", nomeArquivo);

            if (!System.IO.File.Exists(caminho)) return NotFound();

            var tipo = Path.GetExtension(nomeArquivo).ToLowerInvariant() switch
            {
                ".jpg" or ".jpeg" => "image/jpeg",
                ".gif" => "image/gif",
                ".webp" => "image/webp",
                _ => "image/png",
            };

            if (!string.IsNullOrEmpty(download))
            {
                return PhysicalFile(caminho, tipo, $"imagem{Path.GetExtension(nomeArquivo)}");
            }

            return PhysicalFile(caminho, tipo);
        }

        [HttpPut("lidas/{remetenteId}/{destinatarioId}")]
        public async Task<IActionResult> MarcarLidas(int remetenteId, int destinatarioId)
        {
            await _salvar.MarcarComoLidasAsync(remetenteId, destinatarioId);

            await _hubContext.Clients
                .Group($"user_{remetenteId}")
                .SendAsync("MensagensLidas", destinatarioId);

            return Ok();
        }

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }
    }
}
