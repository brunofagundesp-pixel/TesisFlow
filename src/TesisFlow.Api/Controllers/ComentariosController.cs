using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Core.Servicos.Comentarios;
using TesisFlow.Core.Servicos.Notificacoes;
using TesisFlow.Modelo.DTOs;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ComentariosController : ControllerBase
    {
        private readonly ComentarioConsultar _consultar;
        private readonly ComentarioSalvar _salvar;
        private readonly ComentarioExcluir _excluir;
        private readonly ApplicationDbContextTesisFlow _context;
        private readonly NotificacaoServico _notificacaoServico;

        public ComentariosController(ComentarioConsultar consultar, ComentarioSalvar salvar, ComentarioExcluir excluir, ApplicationDbContextTesisFlow context, NotificacaoServico notificacaoServico)
        {
            _consultar = consultar;
            _salvar = salvar;
            _excluir = excluir;
            _context = context;
            _notificacaoServico = notificacaoServico;
        }

        [HttpGet("atendimento/{atendimentoId}")]
        public async Task<IActionResult> GetByAtendimento(int atendimentoId, [FromQuery] int skip = 0, [FromQuery] int take = 10)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();

            var resultado = await _consultar.ObterPorAtendimentoPaginadoAsync(atendimentoId, Math.Max(0, skip), Math.Clamp(take, 1, 50));
            return Ok(new { resultado.Comentarios, resultado.TemMais });
        }

        [HttpGet("tarefa/{tarefaId}")]
        public async Task<IActionResult> GetByTarefa(int tarefaId, [FromQuery] int skip = 0, [FromQuery] int take = 10)
        {
            var usuarioId = UsuarioAtual();
            if (!User.IsInRole("Admin") && !await PodeVerTarefaAsync(tarefaId, usuarioId))
                return Forbid();

            var resultado = await _consultar.ObterPorTarefaPaginadoAsync(tarefaId, skip, take);
            return Ok(new { resultado.Comentarios, resultado.TemMais });
        }

        [HttpGet("recentes")]
        public async Task<IActionResult> GetRecentes([FromQuery] int take = 8)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();
            take = Math.Clamp(take, 1, 20);
            var desde = DateTime.UtcNow.AddDays(-7);
            var usuario = await _context.Usuarios.AsNoTracking().Where(u => u.Id == usuarioId).Select(u => new { u.Nome }).FirstOrDefaultAsync();
            if (usuario == null) return Unauthorized();
            var marcadorIdAspas = $"data-mention=\"{usuarioId}\"";
            var marcadorIdAspasSimples = $"data-mention='{usuarioId}'";
            var marcadorNome = "@" + usuario.Nome;
            var recentes = await _context.Comentarios.AsNoTracking()
                .Where(c => c.Ativo && c.ComentarioPaiId == null && c.DataCriacao >= desde && c.TarefaId != null && c.Tarefa!.Ativo
                    && (c.Tarefa.TarefaResponsaveis.Any(r => r.UsuarioId == usuarioId)
                        || ((c.Tarefa.Projeto.LiderId == usuarioId || c.Tarefa.Projeto.Membros.Any(m => m.UsuarioId == usuarioId && m.Ativo
                                && m.Status == TesisFlow.Modelo.Enums.StatusConvite.Aceito))
                            && (c.Texto.Contains(marcadorIdAspas)
                                || c.Texto.Contains(marcadorIdAspasSimples)
                                || c.Texto.Contains(marcadorNome)))))
                .OrderByDescending(c => c.DataCriacao)
                .Take(take)
                .Select(c => new {
                    c.Id, c.Texto, c.TarefaId, c.UsuarioId,
                    usuarioNome = c.Usuario.Nome,
                    c.DataCriacao,
                    tarefaChave = c.Tarefa.Chave,
                    tarefaTitulo = c.Tarefa.Titulo,
                    colegioNome = c.Tarefa.ColegioNome,
                    projetoNome = c.Tarefa.Projeto.Nome,
                    projetoId = c.Tarefa.ProjetoId,
                    membros = c.Tarefa.Projeto.Membros
                        .Where(m => m.Ativo && m.Status == TesisFlow.Modelo.Enums.StatusConvite.Aceito)
                        .Select(m => new {
                            usuarioId = m.UsuarioId,
                            usuarioNome = m.Usuario.Nome,
                            usuarioFoto = m.Usuario.Foto
                        })
                })
                .ToListAsync();
            return Ok(recentes);
        }

        [HttpGet("caixa-de-entrada/opcoes-filtro")]
        public async Task<IActionResult> GetOpcoesFiltro()
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();

            var desde = DateTime.UtcNow.AddDays(-7);
            var baseElegivel = _context.Comentarios.AsNoTracking()
                .Where(c => c.Ativo && c.TarefaId != null && c.Tarefa!.Ativo && c.UsuarioId != usuarioId && c.DataCriacao >= desde);

            var escolas = await baseElegivel
                .Where(c => c.Tarefa!.ColegioNome != null && c.Tarefa!.ColegioNome != "")
                .Select(c => c.Tarefa!.ColegioNome!)
                .Distinct()
                .OrderBy(x => x)
                .ToListAsync();

            var responsaveis = await _context.TarefaResponsaveis.AsNoTracking()
                .Where(r => r.Tarefa.Ativo && r.Tarefa!.DataCriacao >= desde)
                .Where(r => baseElegivel.Any(c => c.TarefaId == r.TarefaId))
                .Select(r => new { r.UsuarioId, r.Usuario.Nome })
                .Distinct()
                .OrderBy(x => x.Nome)
                .ToListAsync();

            var autores = await baseElegivel
                .Select(c => new { c.UsuarioId, c.Usuario.Nome })
                .Distinct()
                .OrderBy(x => x.Nome)
                .ToListAsync();

            return Ok(new { escolas, responsaveis, autores });
        }

        [HttpGet("caixa-de-entrada")]
        public async Task<IActionResult> GetCaixaDeEntrada(
            [FromQuery] int skip = 0,
            [FromQuery] int take = 20,
            [FromQuery] string? interacao = null,
            [FromQuery] string? tarefa = null,
            [FromQuery] List<string>? escola = null,
            [FromQuery] List<int>? responsavel = null,
            [FromQuery] List<int>? autor = null,
            [FromQuery] string? busca = null)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();

            take = Math.Clamp(take, 1, 30);
            if (skip < 0) skip = 0;

            var usuario = await _context.Usuarios.AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => new { u.Nome })
                .FirstOrDefaultAsync();
            if (usuario == null) return Unauthorized();

            var marcadorAspas = $"data-mention=\"{usuarioId}\"";
            var marcadorAspasSimples = $"data-mention='{usuarioId}'";
            var marcadorNome = "@" + usuario.Nome;
            var desde = DateTime.UtcNow.AddDays(-7);

            var baseElegivel = _context.Comentarios.AsNoTracking()
                .Where(c => c.Ativo && c.TarefaId != null && c.Tarefa!.Ativo && c.UsuarioId != usuarioId && c.DataCriacao >= desde);

            var escolas = (escola ?? new List<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
            var responsaveis = (responsavel ?? new List<int>()).Where(x => x > 0).Distinct().ToList();
            var autores = (autor ?? new List<int>()).Where(x => x > 0).Distinct().ToList();
            if (escolas.Count > 0)
                baseElegivel = baseElegivel.Where(c => c.Tarefa!.ColegioNome != null && escolas.Contains(c.Tarefa!.ColegioNome));
            if (responsaveis.Count > 0)
                baseElegivel = baseElegivel.Where(c => c.Tarefa!.TarefaResponsaveis.Any(r => responsaveis.Contains(r.UsuarioId)));
            if (autores.Count > 0)
                baseElegivel = baseElegivel.Where(c => autores.Contains(c.UsuarioId));
            if (!string.IsNullOrWhiteSpace(busca))
                baseElegivel = baseElegivel.Where(c => c.Texto.Contains(busca));

            var direcionadas = Direcionadas(baseElegivel, usuarioId, marcadorAspas, marcadorAspasSimples, marcadorNome);
            var elegiveis = Elegiveis(baseElegivel, usuarioId, marcadorAspas, marcadorAspasSimples, marcadorNome);

            // A caixa de entrada prioriza o que ainda precisa de resposta: comentarios ja
            // respondidos ficam somente no filtro "Ja respondi".
            var pendentes = Pendentes(elegiveis, usuarioId);
            var direcionadasPendentes = Pendentes(direcionadas, usuarioId);

            var contagens = new
            {
                mencoes = await Mencionam(direcionadasPendentes, marcadorAspas, marcadorAspasSimples, marcadorNome).CountAsync(),
                respostas = await RespondemAoUsuario(direcionadasPendentes, usuarioId).CountAsync(),
                aguardando = await AguardandoAtencao(direcionadasPendentes, usuarioId).CountAsync(),
                respondidos = await JaRespondi(elegiveis, usuarioId).CountAsync(),
                naoVisualizados = await pendentes.CountAsync(c => !_context.ComentarioVisualizacoes
                    .Any(v => v.ComentarioId == c.Id && v.UsuarioId == usuarioId)),
                recentes = await pendentes.CountAsync(c => c.DataCriacao >= DateTime.UtcNow.AddHours(-24)),
                comAnexos = await ComAnexo(pendentes).CountAsync(),
                total = await pendentes.CountAsync()
            };

            var consulta = pendentes;
            switch ((interacao ?? string.Empty).Trim().ToLowerInvariant())
            {
                case "mencoes":
                    consulta = Mencionam(direcionadasPendentes, marcadorAspas, marcadorAspasSimples, marcadorNome);
                    break;
                case "respostas":
                    consulta = RespondemAoUsuario(direcionadasPendentes, usuarioId);
                    break;
                case "aguardando":
                    consulta = AguardandoAtencao(direcionadasPendentes, usuarioId);
                    break;
                case "respondidos":
                    consulta = JaRespondi(elegiveis, usuarioId);
                    break;
            }

            switch ((tarefa ?? string.Empty).Trim().ToLowerInvariant())
            {
                case "recentes":
                    consulta = consulta.Where(c => c.DataCriacao >= DateTime.UtcNow.AddHours(-24));
                    break;
                case "anexos":
                    consulta = ComAnexo(consulta);
                    break;
            }

            var itens = await consulta
                .OrderByDescending(c => c.DataCriacao)
                .Skip(skip)
                .Take(take + 1)
                .Select(c => new
                {
                    c.Id,
                    c.Texto,
                    c.TarefaId,
                    c.UsuarioId,
                    usuarioNome = c.Usuario.Nome,
                    usuarioFoto = c.Usuario.Foto,
                    c.DataCriacao,
                    c.ComentarioPaiId,
                    paiTexto = c.ComentarioPai != null ? c.ComentarioPai.Texto : null,
                    paiAutorNome = c.ComentarioPai != null ? c.ComentarioPai.Usuario.Nome : null,
                    paiAutorId = c.ComentarioPai != null ? c.ComentarioPai.UsuarioId : (int?)null,
                    minhaRespostaData = _context.Comentarios
                        .Where(r => r.Ativo && r.UsuarioId == usuarioId && r.ComentarioPaiId != null
                            && r.ComentarioPaiId == (c.ComentarioPaiId ?? c.Id))
                        .Max(r => (DateTime?)r.DataCriacao),
                    tarefaChave = c.Tarefa.Chave,
                    tarefaTitulo = c.Tarefa.Titulo,
                    colegioNome = c.Tarefa.ColegioNome,
                    projetoNome = c.Tarefa.Projeto.Nome,
                    projetoIcone = c.Tarefa.Projeto.Icone,
                    projetoCor = c.Tarefa.Projeto.Cor,
                    projetoId = c.Tarefa.ProjetoId,
                    souResponsavel = c.Tarefa.TarefaResponsaveis.Any(r => r.UsuarioId == usuarioId),
                    visualizado = _context.ComentarioVisualizacoes.Any(v => v.ComentarioId == c.Id && v.UsuarioId == usuarioId),
                    membros = c.Tarefa.Projeto.Membros
                        .Where(m => m.Ativo && m.Status == TesisFlow.Modelo.Enums.StatusConvite.Aceito)
                        .Select(m => new
                        {
                            usuarioId = m.UsuarioId,
                            usuarioNome = m.Usuario.Nome,
                            usuarioFoto = m.Usuario.Foto
                        })
                })
                .ToListAsync();

            var temMais = itens.Count > take;
            if (temMais) itens = itens.Take(take).ToList();

            var lista = itens.Select(c => new
            {
                c.Id,
                c.Texto,
                c.TarefaId,
                c.UsuarioId,
                c.usuarioNome,
                c.usuarioFoto,
                dataCriacao = ComoUtc(c.DataCriacao),
                c.ComentarioPaiId,
                c.paiTexto,
                c.paiAutorNome,
                c.tarefaChave,
                c.tarefaTitulo,
                c.colegioNome,
                c.projetoNome,
                c.projetoIcone,
                c.projetoCor,
                c.projetoId,
                c.membros,
                mencionouVoce = c.Texto.Contains(marcadorAspas)
                    || c.Texto.Contains(marcadorAspasSimples)
                    || c.Texto.Contains(marcadorNome),
                respondeuAoSeuComentario = c.paiAutorId == usuarioId,
                respondi = c.minhaRespostaData != null,
                visualizado = c.visualizado,
                minhaRespostaData = c.minhaRespostaData.HasValue ? ComoUtc(c.minhaRespostaData.Value) : (DateTime?)null,
                comentouNaSuaTarefa = c.souResponsavel,
                temAnexo = c.Texto.Contains("<img")
            }).ToList();

            return Ok(new { itens = lista, temMais, contagens });
        }

        [HttpPost("visualizacoes")]
        public async Task<IActionResult> MarcarVisualizados([FromBody] ComentarioVisualizacoesDTO dto)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();

            var ids = (dto?.ComentarioIds ?? new List<int>())
                .Where(id => id > 0)
                .Distinct()
                .Take(200)
                .ToList();

            if (ids.Count == 0) return NoContent();

            var jaVisualizados = await _context.ComentarioVisualizacoes
                .Where(v => v.UsuarioId == usuarioId && EF.Constant(ids).Contains(v.ComentarioId))
                .Select(v => v.ComentarioId)
                .ToListAsync();

            foreach (var comentarioId in ids.Except(jaVisualizados))
            {
                _context.ComentarioVisualizacoes.Add(new ComentarioVisualizacao
                {
                    ComentarioId = comentarioId,
                    UsuarioId = usuarioId
                });
            }

            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpPost]
        public async Task<IActionResult> Post([FromBody] ComentarioSalvarDTO dto)
        {
            if (UsuarioAtual() <= 0) return Unauthorized();
            if (string.IsNullOrWhiteSpace(dto.Texto)) return BadRequest(new { mensagem = "Texto do comentario e obrigatorio." });
            if (dto.TarefaId == null && dto.AtendimentoId == null)
                return BadRequest(new { mensagem = "Informe a tarefa ou o atendimento do comentario." });

            var comentario = await _salvar.CriarAsync(dto);
            var criado = await _context.Comentarios.AsNoTracking()
                .Include(c => c.Usuario)
                .FirstAsync(c => c.Id == comentario.Id);

            // Notifica (em tempo real) os interessados: responsaveis da tarefa e autor do comentario pai.
            if (dto.TarefaId.HasValue)
            {
                try
                {
                    var tarefa = await _context.Tarefas.AsNoTracking()
                        .Include(t => t.TarefaResponsaveis)
                        .FirstOrDefaultAsync(t => t.Id == dto.TarefaId.Value);
                    if (tarefa != null)
                    {
                        var destinatarios = new HashSet<int>();
                        foreach (var r in tarefa.TarefaResponsaveis)
                        {
                            if (r.UsuarioId != comentario.UsuarioId)
                                destinatarios.Add(r.UsuarioId);
                        }
                        if (dto.ComentarioPaiId.HasValue)
                        {
                            var pai = await _context.Comentarios.AsNoTracking()
                                .FirstOrDefaultAsync(c => c.Id == dto.ComentarioPaiId.Value);
                            if (pai != null && pai.UsuarioId != comentario.UsuarioId)
                                destinatarios.Add(pai.UsuarioId);
                        }

                        // Notifica tambem usuarios mencionados no texto (@mention).
                        foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(dto.Texto ?? string.Empty, @"data-mention\s*=\s*['""]?(\d+)['""]?"))
                        {
                            if (int.TryParse(m.Groups[1].Value, out var mencionadoId) && mencionadoId != comentario.UsuarioId)
                                destinatarios.Add(mencionadoId);
                        }

                        var autorNome = criado.Usuario?.Nome ?? "Alguem";
                        var titulo = dto.ComentarioPaiId.HasValue
                            ? $"{autorNome} respondeu seu comentario em {tarefa.Chave}"
                            : $"{autorNome} comentou em {tarefa.Chave}";

                        Console.WriteLine($"[Comentario] tarefa={tarefa.Id} destinatarios={destinatarios.Count} ({string.Join(",", destinatarios)})");
                        foreach (var dest in destinatarios)
                        {
                            await _notificacaoServico.CriarENotificarAsync(
                                titulo,
                                null,
                                "comentario",
                                $"/tarefas/{tarefa.Chave}",
                                dest,
                                tarefa.Id,
                                tarefa.ProjetoId);
                            Console.WriteLine($"[Comentario] notificacao enviada para {dest}");
                        }
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[Comentario] ERRO notificacao: {ex}");
                    // Nao bloqueia a criacao do comentario por falha na notificacao.
                }
            }

            return Created(string.Empty, ComentarioConsultar.MapToDTO(criado));
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Put(int id, [FromBody] ComentarioSalvarDTO dto)
        {
            if (!await EhDonoOuAdminAsync(id))
                return Forbid();

            if (string.IsNullOrWhiteSpace(dto.Texto)) return BadRequest(new { mensagem = "Texto do comentario e obrigatorio." });

            try
            {
                var comentario = await _salvar.AtualizarAsync(id, dto);
                return Ok(ComentarioConsultar.MapToDTO(comentario));
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            if (!await EhDonoOuAdminAsync(id))
                return Forbid();

            try
            {
                await _excluir.ExcluirAsync(id);
                return NoContent();
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        [HttpPost("{id}/curtir")]
        public async Task<IActionResult> Curtir(int id)
        {
            try
            {
                await _salvar.CurtirAsync(id);
                return Ok();
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        [HttpPost("{id}/reacoes")]
        public async Task<IActionResult> Reagir(int id, [FromBody] ReacaoSalvarDTO dto)
        {
            var existente = await _context.ComentarioReacoes
                .FirstOrDefaultAsync(r => r.ComentarioId == id && r.UsuarioId == dto.UsuarioId);

            if (existente != null)
            {
                if (existente.Emoji == dto.Emoji)
                {
                    _context.ComentarioReacoes.Remove(existente);
                }
                else
                {
                    existente.Emoji = dto.Emoji;
                }
            }
            else
            {
                _context.ComentarioReacoes.Add(new ComentarioReacao
                {
                    ComentarioId = id,
                    UsuarioId = dto.UsuarioId,
                    Emoji = dto.Emoji
                });
            }

            await _context.SaveChangesAsync();
            return Ok(await ListarReacoesAsync(id));
        }

        [HttpGet("{id}/reacoes")]
        public async Task<IActionResult> ListarReacoes(int id)
        {
            return Ok(await ListarReacoesAsync(id));
        }

        [HttpGet("reacoes")]
        public async Task<IActionResult> ListarReacoesEmLote([FromQuery] string ids)
        {
            var idLista = (ids ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(s => int.TryParse(s, out var n) ? n : (int?)null)
                .Where(n => n.HasValue)
                .Select(n => n!.Value)
                .Distinct()
                .ToList();

            if (idLista.Count == 0)
                return Ok(new Dictionary<int, List<ReacaoDTO>>());

            var reacoes = await _context.ComentarioReacoes
                .Where(r => EF.Constant(idLista).Contains(r.ComentarioId))
                .Include(r => r.Usuario)
                .ToListAsync();

            var resultado = reacoes
                .GroupBy(r => r.ComentarioId)
                .ToDictionary(g => g.Key, g => AgruparReacoes(g));

            return Ok(resultado);
        }

        private async Task<List<ReacaoDTO>> ListarReacoesAsync(int comentarioId)
        {
            var reacoes = await _context.ComentarioReacoes
                .Where(r => r.ComentarioId == comentarioId)
                .Include(r => r.Usuario)
                .ToListAsync();

            return AgruparReacoes(reacoes);
        }

        private static List<ReacaoDTO> AgruparReacoes(IEnumerable<ComentarioReacao> reacoes) =>
            reacoes
                .GroupBy(r => r.Emoji)
                .Select(g => new ReacaoDTO
                {
                    Emoji = g.Key,
                    Quantidade = g.Count(),
                    Usuarios = g.Select(r => new ReacaoUsuarioDTO
                    {
                        UsuarioId = r.UsuarioId,
                        UsuarioNome = r.Usuario.Nome
                    }).ToList()
                })
                .ToList();

        private static DateTime ComoUtc(DateTime data) =>
            data.Kind == DateTimeKind.Utc ? data : DateTime.SpecifyKind(data, DateTimeKind.Utc);

        private static IQueryable<Comentario> Mencionam(IQueryable<Comentario> consulta, string marcadorAspas, string marcadorAspasSimples, string marcadorNome) =>
            consulta.Where(c => c.Texto.Contains(marcadorAspas)
                || c.Texto.Contains(marcadorAspasSimples)
                || c.Texto.Contains(marcadorNome));

        private static IQueryable<Comentario> RespondemAoUsuario(IQueryable<Comentario> consulta, int usuarioId) =>
            consulta.Where(c => c.ComentarioPaiId != null && c.ComentarioPai!.UsuarioId == usuarioId);

        private static IQueryable<Comentario> Direcionadas(IQueryable<Comentario> consulta, int usuarioId, string marcadorAspas, string marcadorAspasSimples, string marcadorNome) =>
            consulta.Where(c => c.Texto.Contains(marcadorAspas)
                || c.Texto.Contains(marcadorAspasSimples)
                || c.Texto.Contains(marcadorNome)
                || (c.ComentarioPaiId != null && c.ComentarioPai!.UsuarioId == usuarioId));

        private static IQueryable<Comentario> Elegiveis(IQueryable<Comentario> consulta, int usuarioId, string marcadorAspas, string marcadorAspasSimples, string marcadorNome) =>
            consulta.Where(c => c.Texto.Contains(marcadorAspas)
                || c.Texto.Contains(marcadorAspasSimples)
                || c.Texto.Contains(marcadorNome)
                || (c.ComentarioPaiId != null && c.ComentarioPai!.UsuarioId == usuarioId)
                || (c.TarefaId != null && c.Tarefa!.TarefaResponsaveis.Any(r => r.UsuarioId == usuarioId)));

        private static IQueryable<Comentario> ComAnexo(IQueryable<Comentario> consulta) =>
            consulta.Where(c => c.Texto.Contains("<img"));

        private IQueryable<Comentario> Pendentes(IQueryable<Comentario> consulta, int usuarioId) =>
            consulta.Where(c => !_context.Comentarios.Any(r => r.Ativo && r.UsuarioId == usuarioId
                && r.ComentarioPaiId != null
                && r.ComentarioPaiId == (c.ComentarioPaiId ?? c.Id)));

        private IQueryable<Comentario> JaRespondi(IQueryable<Comentario> consulta, int usuarioId) =>
            consulta.Where(c => _context.Comentarios.Any(r => r.Ativo && r.UsuarioId == usuarioId
                && r.ComentarioPaiId != null
                && r.ComentarioPaiId == (c.ComentarioPaiId ?? c.Id)));

        private IQueryable<Comentario> AguardandoAtencao(IQueryable<Comentario> consulta, int usuarioId) =>
            consulta.Where(c => !_context.Comentarios.Any(r => r.Ativo && r.UsuarioId == usuarioId
                && r.TarefaId == c.TarefaId
                && r.DataCriacao > c.DataCriacao
                && ((c.ComentarioPaiId != null && r.ComentarioPaiId == c.ComentarioPaiId && r.Id != c.Id)
                    || (c.ComentarioPaiId == null && r.ComentarioPaiId == c.Id))));

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }

        private async Task<bool> EhDonoOuAdminAsync(int comentarioId)
        {
            if (User.IsInRole("Admin")) return true;

            var comentario = await _context.Comentarios.FirstOrDefaultAsync(c => c.Id == comentarioId);
            if (comentario == null) return false;

            return comentario.UsuarioId == UsuarioAtual();
        }

        private async Task<bool> PodeVerTarefaAsync(int tarefaId, int usuarioId)
        {
            var tarefa = await _context.Tarefas.FirstOrDefaultAsync(t => t.Id == tarefaId);
            if (tarefa == null) return false;

            var projetoId = tarefa.ProjetoId;

            var ehLider = await _context.Projetos.AnyAsync(p => p.Id == projetoId && p.LiderId == usuarioId);
            if (ehLider) return true;

            return await _context.ProjetoMembros.AnyAsync(pm => pm.ProjetoId == projetoId
                && pm.UsuarioId == usuarioId && pm.Ativo && pm.Status == TesisFlow.Modelo.Enums.StatusConvite.Aceito);
        }
    }
}
