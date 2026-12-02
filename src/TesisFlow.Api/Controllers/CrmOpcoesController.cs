using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CrmOpcoesController : ControllerBase
    {
        private readonly ApplicationDbContextTesisFlow _db;

        public CrmOpcoesController(ApplicationDbContextTesisFlow db)
        {
            _db = db;
        }

        [HttpGet]
        public async Task<IActionResult> Get([FromQuery] string categoria, [FromQuery] string? busca)
        {
            if (string.IsNullOrWhiteSpace(categoria)) return BadRequest();

            var q = _db.CrmOpcoes.Where(o => o.Categoria == categoria && o.Ativo);
            if (!string.IsNullOrWhiteSpace(busca))
            {
                var t = busca.Trim().ToLower();
                q = q.Where(o => o.Nome.ToLower().Contains(t));
            }

            var itens = await q.OrderBy(o => o.Nome).ToListAsync();
            return Ok(itens.Select(o => new { id = o.Id, nome = o.Nome, categoria = o.Categoria }));
        }

        [HttpPost]
        public async Task<IActionResult> Post([FromBody] CrmOpcaoPayload payload)
        {
            if (string.IsNullOrWhiteSpace(payload.Categoria) || string.IsNullOrWhiteSpace(payload.Nome))
                return BadRequest();

            var nome = payload.Nome.Trim();
            var existente = await _db.CrmOpcoes.FirstOrDefaultAsync(o => o.Categoria == payload.Categoria && o.Nome == nome);
            if (existente != null)
                return Ok(new { id = existente.Id, nome = existente.Nome, categoria = existente.Categoria });

            var opcao = new CrmOpcao { Categoria = payload.Categoria, Nome = nome };
            _db.CrmOpcoes.Add(opcao);
            await _db.SaveChangesAsync();
            return Ok(new { id = opcao.Id, nome = opcao.Nome, categoria = opcao.Categoria });
        }
    }

    public class CrmOpcaoPayload
    {
        public string Categoria { get; set; } = string.Empty;
        public string Nome { get; set; } = string.Empty;
    }
}