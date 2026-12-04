using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Core.Servicos.Tarefas;
using TesisFlow.Modelo.Enums;

namespace TesisFlow.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class AdministracaoController : ControllerBase
{
    private readonly ApplicationDbContextTesisFlow _db;
    public AdministracaoController(ApplicationDbContextTesisFlow db) => _db = db;

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard(
        [FromQuery] int? dias = null,
        [FromQuery] DateTime? inicio = null,
        [FromQuery] DateTime? fim = null,
        [FromQuery] string? escola = null,
        [FromQuery] int? projetoId = null,
        [FromQuery] int? usuarioId = null,
        [FromQuery] string? vinculo = null,
        [FromQuery] int? status = null,
        [FromQuery] int? prioridade = null,
        [FromQuery] string? busca = null)
    {
        var usaDatasPersonalizadas = inicio.HasValue || fim.HasValue;
        var diasEfetivos = usaDatasPersonalizadas ? 0 : (dias ?? 7);
        if (!usaDatasPersonalizadas && diasEfetivos is not (7 or 30))
            return BadRequest(new { mensagem = "O período rápido deve ser 7 ou 30 dias." });

        DateTime? desde;
        DateTime? ateExclusivo;
        if (usaDatasPersonalizadas)
        {
            desde = inicio?.Date;
            ateExclusivo = fim?.Date.AddDays(1);
            if (desde.HasValue && ateExclusivo.HasValue && desde.Value >= ateExclusivo.Value)
                return BadRequest(new { mensagem = "A data inicial deve ser anterior à data final." });
        }
        else
        {
            ateExclusivo = DateTime.UtcNow;
            desde = ateExclusivo.Value.AddDays(-diasEfetivos);
        }

        var tarefasBase = _db.Tarefas.AsNoTracking().Where(t => t.Ativo && t.DataExclusao == null);
        if (!string.IsNullOrWhiteSpace(escola)) tarefasBase = tarefasBase.Where(t => t.ColegioNome == escola);
        if (projetoId.HasValue) tarefasBase = tarefasBase.Where(t => t.ProjetoId == projetoId.Value);
        if (status.HasValue && Enum.IsDefined(typeof(StatusTarefa), status.Value))
            tarefasBase = tarefasBase.Where(t => (int)t.Status == status.Value);
        if (prioridade.HasValue && Enum.IsDefined(typeof(PrioridadeTarefa), prioridade.Value))
            tarefasBase = tarefasBase.Where(t => (int)t.Prioridade == prioridade.Value);
        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            tarefasBase = tarefasBase.Where(t => t.Titulo.Contains(termo) || (t.Chave != null && t.Chave.Contains(termo)) || (t.ColegioNome != null && t.ColegioNome.Contains(termo)));
        }
        if (usuarioId.HasValue)
        {
            tarefasBase = (vinculo ?? "todos").ToLowerInvariant() switch
            {
                "criador" => tarefasBase.Where(t => t.CriadorId == usuarioId.Value),
                "responsavel" => tarefasBase.Where(t => t.TarefaResponsaveis.Any(r => r.UsuarioId == usuarioId.Value)),
                "comentou" => tarefasBase.Where(t => t.Comentarios.Any(c => c.Ativo && c.UsuarioId == usuarioId.Value)),
                _ => tarefasBase.Where(t => t.CriadorId == usuarioId.Value ||
                    t.TarefaResponsaveis.Any(r => r.UsuarioId == usuarioId.Value) ||
                    t.Comentarios.Any(c => c.Ativo && c.UsuarioId == usuarioId.Value))
            };
        }

        var tarefasPeriodo = tarefasBase;
        if (desde.HasValue) tarefasPeriodo = tarefasPeriodo.Where(t => t.DataCriacao >= desde.Value);
        if (ateExclusivo.HasValue) tarefasPeriodo = tarefasPeriodo.Where(t => t.DataCriacao < ateExclusivo.Value);

        var comentariosRecentes = _db.Comentarios.AsNoTracking()
            .Where(c => c.Ativo && c.TarefaId != null && tarefasPeriodo.Select(t => t.Id).Contains(c.TarefaId.Value));
        if (usuarioId.HasValue && string.Equals(vinculo, "comentou", StringComparison.OrdinalIgnoreCase))
            comentariosRecentes = comentariosRecentes.Where(c => c.UsuarioId == usuarioId.Value);

        var todosUsuarios = await _db.Usuarios.AsNoTracking()
            .Select(u => new { u.Id, u.Nome, u.Email, u.Ativo }).OrderBy(u => u.Nome).ToListAsync();
        var criadasPorUsuario = await tarefasPeriodo.GroupBy(t => t.CriadorId)
            .Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var concluidasAtribuidasPorUsuario = await _db.TarefaResponsaveis.AsNoTracking()
            .Where(r => r.Tarefa.Status == StatusTarefa.Feito &&
                tarefasPeriodo.Select(t => t.Id).Contains(r.TarefaId))
            .GroupBy(r => r.UsuarioId).Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var abertasAtribuidasPorUsuario = await _db.TarefaResponsaveis.AsNoTracking()
            .Where(r => r.Tarefa.Status != StatusTarefa.Feito && r.Tarefa.Status != StatusTarefa.Cancelado &&
                tarefasPeriodo.Select(t => t.Id).Contains(r.TarefaId))
            .GroupBy(r => r.UsuarioId).Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var comentariosPorUsuario = await comentariosRecentes.GroupBy(c => c.UsuarioId)
            .Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var porEscola = await tarefasPeriodo.Where(t => t.ColegioNome != null && t.ColegioNome != "").GroupBy(t => t.ColegioNome)
            .Select(g => new { Escola = g.Key, Total = g.Count() }).OrderByDescending(g => g.Total).Take(10).ToListAsync();
        var porStatus = await tarefasPeriodo.GroupBy(t => t.Status)
            .Select(g => new { Status = (int)g.Key, Total = g.Count() }).OrderByDescending(g => g.Total).ToListAsync();
        var porPrioridade = await tarefasPeriodo.GroupBy(t => t.Prioridade)
            .Select(g => new { Prioridade = (int)g.Key, Total = g.Count() }).OrderByDescending(g => g.Prioridade).ToListAsync();
        var porProjeto = await tarefasPeriodo.GroupBy(t => new { t.ProjetoId, Projeto = t.Projeto.Nome, Icone = t.Projeto.Icone, Cor = t.Projeto.Cor })
            .Select(g => new { g.Key.ProjetoId, g.Key.Projeto, g.Key.Icone, g.Key.Cor, Total = g.Count() }).OrderByDescending(g => g.Total).Take(8).ToListAsync();
        var escolasDisponiveis = await _db.Tarefas.AsNoTracking()
            .Where(t => t.Ativo && t.DataExclusao == null && t.ColegioNome != null && t.ColegioNome != "")
            .Select(t => t.ColegioNome!).Distinct().OrderBy(x => x).ToListAsync();
        var projetosDisponiveis = await _db.Projetos.AsNoTracking().Where(p => p.Tarefas.Any(t => t.Ativo && t.DataExclusao == null))
            .Select(p => new { p.Id, p.Nome, p.Icone, p.Cor }).OrderBy(p => p.Nome).ToListAsync();

        var agora = DateTime.UtcNow;
        var totalCriadas = await tarefasPeriodo.CountAsync();
        var resolvidas = await tarefasPeriodo.CountAsync(t => t.Status == StatusTarefa.Feito);
        var atrasadas = await tarefasPeriodo.CountAsync(t => t.DataEntrega != null && t.DataEntrega < agora && t.Status != StatusTarefa.Feito && t.Status != StatusTarefa.Cancelado);
        var emAndamento = await tarefasPeriodo.CountAsync(t => t.Status == StatusTarefa.Andamento);
        var prioridadeAlta = await tarefasPeriodo.CountAsync(t => (t.Prioridade == PrioridadeTarefa.Alta || t.Prioridade == PrioridadeTarefa.Critica) && t.Status != StatusTarefa.Feito && t.Status != StatusTarefa.Cancelado);
        var backlog = await tarefasPeriodo.CountAsync(t => t.Status == StatusTarefa.Backlog);
        var totalComentarios = await comentariosRecentes.CountAsync();
        var tarefasAtencao = await tarefasPeriodo
            .Where(t => t.Status != StatusTarefa.Feito && t.Status != StatusTarefa.Cancelado &&
                ((t.DataEntrega != null && t.DataEntrega < agora) || t.Prioridade == PrioridadeTarefa.Critica))
            .OrderByDescending(t => t.DataEntrega != null && t.DataEntrega < agora)
            .ThenByDescending(t => t.Prioridade)
            .ThenBy(t => t.DataEntrega)
            .Take(10)
            .Select(t => new
            {
                t.Id,
                t.Chave,
                t.Titulo,
                Projeto = t.Projeto.Nome,
                ProjetoIcone = t.Projeto.Icone,
                ProjetoCor = t.Projeto.Cor,
                Escola = t.ColegioNome,
                Status = (int)t.Status,
                Prioridade = (int)t.Prioridade,
                t.DataEntrega,
                Atrasada = t.DataEntrega != null && t.DataEntrega < agora,
                Responsaveis = t.TarefaResponsaveis
                    .Select(r => new { r.UsuarioId, Nome = r.Usuario.Nome, Foto = r.Usuario.Foto })
                    .ToList()
            })
            .ToListAsync();

        var idsSemChave = tarefasAtencao.Where(t => string.IsNullOrWhiteSpace(t.Chave)).Select(t => t.Id).OrderBy(id => id).ToList();
        if (idsSemChave.Count > 0)
        {
            var maioresPorPrefixo = new Dictionary<string, int>();
            var chavesGeradas = new Dictionary<int, string>();
            foreach (var idSemChave in idsSemChave)
            {
                var ent = await _db.Tarefas
                    .Include(t => t.Projeto)
                    .FirstOrDefaultAsync(t => t.Id == idSemChave);
                if (ent == null) continue;
                if (!string.IsNullOrWhiteSpace(ent.Chave))
                {
                    chavesGeradas[ent.Id] = ent.Chave;
                    continue;
                }
                var prefixo = TarefaSalvar.GerarPrefixo(ent.Projeto.Nome);
                if (!maioresPorPrefixo.TryGetValue(prefixo, out var maior))
                {
                    var existentes = await _db.Tarefas.AsNoTracking()
                        .Where(t => t.Chave != null && t.Chave.StartsWith(prefixo + "-"))
                        .Select(t => t.Chave)
                        .ToListAsync();
                    maior = TarefaSalvar.MaiorNumeroChave(existentes);
                }
                maior++;
                maioresPorPrefixo[prefixo] = maior;
                ent.Chave = $"{prefixo}-{maior}";
                chavesGeradas[ent.Id] = ent.Chave;
            }
            await _db.SaveChangesAsync();

            tarefasAtencao = tarefasAtencao.Select(t => new
            {
                t.Id,
                Chave = chavesGeradas.TryGetValue(t.Id, out var c) ? c : t.Chave,
                t.Titulo,
                t.Projeto,
                t.ProjetoIcone,
                t.ProjetoCor,
                t.Escola,
                t.Status,
                t.Prioridade,
                t.DataEntrega,
                t.Atrasada,
                t.Responsaveis
            }).ToList();
        }
        var usuariosFiltrados = usuarioId.HasValue
            ? todosUsuarios.Where(u => u.Id == usuarioId.Value)
            : todosUsuarios;
        var porUsuario = usuariosFiltrados.Select(u => new
        {
            u.Id, u.Nome, u.Email,
            TarefasCriadas = criadasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            TarefasConcluidas = concluidasAtribuidasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            TarefasAbertasAtribuidas = abertasAtribuidasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            Comentarios = comentariosPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0
        }).OrderByDescending(u => u.TarefasCriadas + u.TarefasConcluidas + u.TarefasAbertasAtribuidas + u.Comentarios).ThenBy(u => u.Nome);

        var ateRetorno = ateExclusivo?.AddTicks(-1);
        return Ok(new
        {
            dias = diasEfetivos, desde, ate = ateRetorno, usuariosAtivos = todosUsuarios.Count(u => u.Ativo),
            tarefasCriadas = totalCriadas, tarefasAtrasadas = atrasadas, tarefasResolvidas = resolvidas,
            tarefasEmAndamento = emAndamento, tarefasPrioridadeAlta = prioridadeAlta,
            backlog, comentarios = totalComentarios, tarefasPorUsuario = porUsuario,
            tarefasPorEscola = porEscola, tarefasPorStatus = porStatus,
            tarefasPorPrioridade = porPrioridade, tarefasPorProjeto = porProjeto, tarefasAtencao,
            escolasDisponiveis, projetosDisponiveis,
            usuariosDisponiveis = todosUsuarios.Select(u => new { u.Id, u.Nome, u.Email, u.Ativo }),
            filtros = new { inicio = desde, fim = ateRetorno, escola, projetoId, usuarioId, vinculo, status, prioridade, busca }
        });
    }
}
