using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TesisFlow.Api.Services;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Modelo.DTOs;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AtendimentoAnexosController : ControllerBase
    {
        private readonly ApplicationDbContextTesisFlow _context;
        private readonly CaminhosService _caminhos;

        public AtendimentoAnexosController(ApplicationDbContextTesisFlow context, CaminhosService caminhos)
        {
            _context = context;
            _caminhos = caminhos;
        }

        [HttpGet("atendimento/{atendimentoId}")]
        public async Task<IActionResult> Listar(int atendimentoId)
        {
            var anexos = await _context.AtendimentoAnexos
                .Where(a => a.AtendimentoId == atendimentoId && a.Ativo)
                .OrderByDescending(a => a.DataCriacao)
                .Select(a => new AtendimentoAnexoDTO
                {
                    Id = a.Id,
                    AtendimentoId = a.AtendimentoId,
                    NomeArquivo = a.NomeArquivo,
                    Tipo = a.Tipo,
                    Tamanho = a.Tamanho,
                    UsuarioId = a.UsuarioId,
                    DataCriacao = a.DataCriacao.Kind == DateTimeKind.Utc ? a.DataCriacao : DateTime.SpecifyKind(a.DataCriacao, DateTimeKind.Utc)
                })
                .ToListAsync();

            return Ok(anexos);
        }

        [HttpPost("upload/{atendimentoId}")]
        public async Task<IActionResult> Upload(int atendimentoId, [FromForm] IFormFile arquivo, [FromForm] int usuarioId)
        {
            if (arquivo == null || arquivo.Length == 0)
                return BadRequest("Arquivo invalido.");

            var uploadsDir = Path.Combine(_caminhos.UploadsBasePath, "crm", atendimentoId.ToString());
            Directory.CreateDirectory(uploadsDir);

            var nomeUnico = $"{Guid.NewGuid()}_{arquivo.FileName}";
            var caminho = Path.Combine(uploadsDir, nomeUnico);

            using var stream = new FileStream(caminho, FileMode.Create);
            await arquivo.CopyToAsync(stream);

            var anexo = new AtendimentoAnexo
            {
                AtendimentoId = atendimentoId,
                NomeArquivo = arquivo.FileName,
                Caminho = nomeUnico,
                Tipo = arquivo.ContentType,
                Tamanho = arquivo.Length,
                UsuarioId = UsuarioAtual()
            };

            _context.AtendimentoAnexos.Add(anexo);
            await _context.SaveChangesAsync();

            return Ok(new AtendimentoAnexoDTO
            {
                Id = anexo.Id,
                AtendimentoId = anexo.AtendimentoId,
                NomeArquivo = anexo.NomeArquivo,
                Tipo = anexo.Tipo,
                Tamanho = anexo.Tamanho,
                UsuarioId = anexo.UsuarioId,
                DataCriacao = anexo.DataCriacao.Kind == DateTimeKind.Utc ? anexo.DataCriacao : DateTime.SpecifyKind(anexo.DataCriacao, DateTimeKind.Utc)
            });
        }

        [HttpGet("download/{id}")]
        public async Task<IActionResult> Download(int id, [FromQuery] bool download = false)
        {
            var anexo = await _context.AtendimentoAnexos.FindAsync(id);
            if (anexo == null) return NotFound();

            var uploadsDir = Path.Combine(_caminhos.UploadsBasePath, "crm", anexo.AtendimentoId.ToString());
            var caminho = Path.Combine(uploadsDir, anexo.Caminho);

            if (!System.IO.File.Exists(caminho)) return NotFound();
            bool preview = !download && (anexo.Tipo.StartsWith("image/", StringComparison.OrdinalIgnoreCase) || anexo.Tipo.Equals("application/pdf", StringComparison.OrdinalIgnoreCase));
            if (preview) return PhysicalFile(caminho, anexo.Tipo);
            return PhysicalFile(caminho, anexo.Tipo, anexo.NomeArquivo);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Excluir(int id)
        {
            var anexo = await _context.AtendimentoAnexos.FindAsync(id);
            if (anexo == null) return NotFound();

            anexo.Ativo = false;
            await _context.SaveChangesAsync();
            return NoContent();
        }

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }
    }

    public class AtendimentoAnexoDTO
    {
        public int Id { get; set; }
        public int AtendimentoId { get; set; }
        public string NomeArquivo { get; set; } = string.Empty;
        public string Tipo { get; set; } = string.Empty;
        public long Tamanho { get; set; }
        public int UsuarioId { get; set; }
        public DateTime DataCriacao { get; set; }
    }
}