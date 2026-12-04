using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Core.Servicos.Acesso;
using TesisFlow.Modelo.DTOs;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/checklist")]
    public class ChecklistController : ControllerBase
    {
        private readonly ApplicationDbContextTesisFlow _context;
        private readonly ProjetoAcessoService _acesso;

        public ChecklistController(ApplicationDbContextTesisFlow context, ProjetoAcessoService acesso)
        {
            _context = context;
            _acesso = acesso;
        }

        [HttpGet("tarefa/{tarefaId}")]
        public async Task<IActionResult> Listar(int tarefaId)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeAcessarTarefaAsync(tarefaId, UsuarioAtual()))
                return Forbid();

            var itens = await _context.ChecklistItens
                .Where(c => c.TarefaId == tarefaId && c.Ativo)
                .OrderBy(c => c.Ordem).ThenBy(c => c.Id)
                .Select(c => new ChecklistItemDTO
                {
                    Id = c.Id,
                    TarefaId = c.TarefaId,
                    Texto = c.Texto,
                    Concluido = c.Concluido,
                    Ordem = c.Ordem,
                    DataCriacao = c.DataCriacao.Kind == DateTimeKind.Utc ? c.DataCriacao : DateTime.SpecifyKind(c.DataCriacao, DateTimeKind.Utc)
                })
                .ToListAsync();

            return Ok(itens);
        }

        [HttpPost("tarefa/{tarefaId}")]
        public async Task<IActionResult> Criar(int tarefaId, [FromBody] ChecklistCreateDTO dto)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(tarefaId, UsuarioAtual()))
                return Forbid();

            if (string.IsNullOrWhiteSpace(dto.Texto))
                return BadRequest("Texto obrigatorio.");

            var ordem = await _context.ChecklistItens.CountAsync(c => c.TarefaId == tarefaId && c.Ativo);
            var item = new ChecklistItem
            {
                TarefaId = tarefaId,
                Texto = dto.Texto.Trim(),
                Concluido = false,
                Ordem = ordem
            };
            _context.ChecklistItens.Add(item);
            await _context.SaveChangesAsync();

            return Ok(new ChecklistItemDTO
            {
                Id = item.Id,
                TarefaId = item.TarefaId,
                Texto = item.Texto,
                Concluido = item.Concluido,
                Ordem = item.Ordem,
                DataCriacao = item.DataCriacao.Kind == DateTimeKind.Utc ? item.DataCriacao : DateTime.SpecifyKind(item.DataCriacao, DateTimeKind.Utc)
            });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Atualizar(int id, [FromBody] ChecklistUpdateDTO dto)
        {
            var item = await _context.ChecklistItens.FindAsync(id);
            if (item == null || !item.Ativo) return NotFound();

            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(item.TarefaId, UsuarioAtual()))
                return Forbid();

            if (dto.Texto != null) item.Texto = dto.Texto.Trim();
            if (dto.Concluido.HasValue) item.Concluido = dto.Concluido.Value;
            if (dto.Ordem.HasValue) item.Ordem = dto.Ordem.Value;

            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Excluir(int id)
        {
            var item = await _context.ChecklistItens.FindAsync(id);
            if (item == null) return NotFound();

            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(item.TarefaId, UsuarioAtual()))
                return Forbid();

            item.Ativo = false;
            await _context.SaveChangesAsync();
            return NoContent();
        }

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }
    }

    public class ChecklistCreateDTO
    {
        public string Texto { get; set; } = string.Empty;
    }

    public class ChecklistUpdateDTO
    {
        public string? Texto { get; set; }
        public bool? Concluido { get; set; }
        public int? Ordem { get; set; }
    }
}