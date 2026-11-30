using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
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
            tarefasBase = tarefasBase.Where(t => t.Titulo.Contains(termo) || (t.Chave != null && t.Chave.Contains(termo)));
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
            .Where(c => c.Ativo && tarefasPeriodo.Select(t => t.Id).Contains(c.TarefaId));
        if (usuarioId.HasValue && string.Equals(vinculo, "comentou", StringComparison.OrdinalIgnoreCase))
            comentariosRecentes = comentariosRecentes.Where(c => c.UsuarioId == usuarioId.Value);

        var todosUsuarios = await _db.Usuarios.AsNoTracking()
            .Select(u => new { u.Id, u.Nome, u.Email, u.Ativo }).OrderBy(u => u.Nome).ToListAsync();
        var criadasPorUsuario = await tarefasPeriodo.GroupBy(t => t.CriadorId)
            .Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var abertasCriadasPorUsuario = await tarefasBase.Where(t => t.Status != StatusTarefa.Feito && t.Status != StatusTarefa.Cancelado)
            .GroupBy(t => t.CriadorId).Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var abertasAtribuidasPorUsuario = await _db.TarefaResponsaveis.AsNoTracking()
            .Where(r => r.Tarefa.Ativo && r.Tarefa.DataExclusao == null &&
                r.Tarefa.Status != StatusTarefa.Feito && r.Tarefa.Status != StatusTarefa.Cancelado &&
                tarefasBase.Select(t => t.Id).Contains(r.TarefaId))
            .GroupBy(r => r.UsuarioId).Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var comentariosPorUsuario = await comentariosRecentes.GroupBy(c => c.UsuarioId)
            .Select(g => new { UsuarioId = g.Key, Total = g.Count() }).ToListAsync();
        var porEscola = await tarefasPeriodo.Where(t => t.ColegioNome != null && t.ColegioNome != "").GroupBy(t => t.ColegioNome)
            .Select(g => new { Escola = g.Key, Total = g.Count() }).OrderByDescending(g => g.Total).Take(10).ToListAsync();
        var porStatus = await tarefasBase.GroupBy(t => t.Status)
            .Select(g => new { Status = (int)g.Key, Total = g.Count() }).OrderByDescending(g => g.Total).ToListAsync();
        var escolasDisponiveis = await _db.Tarefas.AsNoTracking()
            .Where(t => t.Ativo && t.DataExclusao == null && t.ColegioNome != null && t.ColegioNome != "")
            .Select(t => t.ColegioNome!).Distinct().OrderBy(x => x).ToListAsync();
        var projetosDisponiveis = await _db.Projetos.AsNoTracking().Where(p => p.Tarefas.Any(t => t.Ativo && t.DataExclusao == null))
            .Select(p => new { p.Id, p.Nome }).OrderBy(p => p.Nome).ToListAsync();

        var totalCriadas = await tarefasPeriodo.CountAsync();
        var resolvidas = await tarefasPeriodo.CountAsync(t => t.Status == StatusTarefa.Feito);
        var abertas = await tarefasBase.CountAsync(t => t.Status != StatusTarefa.Feito && t.Status != StatusTarefa.Cancelado);
        var backlog = await tarefasBase.CountAsync(t => t.Status == StatusTarefa.Backlog);
        var totalComentarios = await comentariosRecentes.CountAsync();
        var porUsuario = todosUsuarios.Select(u => new
        {
            u.Id, u.Nome, u.Email,
            TarefasCriadas = criadasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            TarefasAbertasCriadas = abertasCriadasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            TarefasAbertasAtribuidas = abertasAtribuidasPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0,
            Comentarios = comentariosPorUsuario.FirstOrDefault(x => x.UsuarioId == u.Id)?.Total ?? 0
        }).OrderByDescending(u => u.TarefasCriadas + u.TarefasAbertasAtribuidas + u.Comentarios).ThenBy(u => u.Nome);

        var ateRetorno = ateExclusivo?.AddTicks(-1);
        return Ok(new
        {
            dias = diasEfetivos, desde, ate = ateRetorno, usuariosAtivos = todosUsuarios.Count(u => u.Ativo),
            tarefasCriadas = totalCriadas, tarefasAbertas = abertas, tarefasResolvidas = resolvidas,
            backlog, comentarios = totalComentarios, tarefasPorUsuario = porUsuario,
            tarefasPorEscola = porEscola, tarefasPorStatus = porStatus, escolasDisponiveis, projetosDisponiveis,
            usuariosDisponiveis = todosUsuarios.Select(u => new { u.Id, u.Nome, u.Email, u.Ativo }),
            filtros = new { inicio = desde, fim = ateRetorno, escola, projetoId, usuarioId, vinculo, status, prioridade, busca }
        });
    }
}
