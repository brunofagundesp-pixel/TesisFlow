using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Modelo.DTOs;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HistoricoAtendimentosController : ControllerBase
    {
        private readonly ApplicationDbContextTesisFlow _context;

        public HistoricoAtendimentosController(ApplicationDbContextTesisFlow context)
        {
            _context = context;
        }

        [HttpGet("atendimento/{atendimentoId}")]
        public async Task<IActionResult> Listar(int atendimentoId)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();

            var historico = await _context.HistoricoAtendimentos
                .AsNoTracking()
                .Where(h => h.AtendimentoId == atendimentoId && h.Ativo)
                .OrderByDescending(h => h.DataCriacao)
                .Select(h => new HistoricoAtendimentoDTO
                {
                    Id = h.Id,
                    AtendimentoId = h.AtendimentoId,
                    Campo = h.Campo,
                    ValorAntigo = h.ValorAntigo,
                    ValorNovo = h.ValorNovo,
                    UsuarioId = h.UsuarioId,
                    UsuarioNome = h.UsuarioNome,
                    DataCriacao = h.DataCriacao.Kind == DateTimeKind.Utc
                        ? h.DataCriacao
                        : DateTime.SpecifyKind(h.DataCriacao, DateTimeKind.Utc)
                })
                .ToListAsync();

            return Ok(historico);
        }

        [HttpPost]
        public async Task<IActionResult> Registrar([FromBody] List<HistoricoAtendimentoSalvarDTO> eventos)
        {
            var usuarioId = UsuarioAtual();
            if (usuarioId <= 0) return Unauthorized();
            if (eventos == null || eventos.Count == 0) return NoContent();

            var usuarioNome = await _context.Usuarios.AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => u.Nome)
                .FirstOrDefaultAsync() ?? string.Empty;

            foreach (var evento in eventos)
            {
                if (evento.AtendimentoId <= 0 || string.IsNullOrWhiteSpace(evento.Campo)) continue;

                _context.HistoricoAtendimentos.Add(new HistoricoAtendimento
                {
                    AtendimentoId = evento.AtendimentoId,
                    Campo = evento.Campo.Trim(),
                    ValorAntigo = string.IsNullOrWhiteSpace(evento.ValorAntigo) ? null : evento.ValorAntigo,
                    ValorNovo = string.IsNullOrWhiteSpace(evento.ValorNovo) ? null : evento.ValorNovo,
                    UsuarioId = usuarioId,
                    UsuarioNome = usuarioNome,
                });
            }

            await _context.SaveChangesAsync();
            return NoContent();
        }

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }
    }
}
