using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TesisFlow.Core.Servicos.Acesso;
using TesisFlow.Core.Servicos.Tarefas;
using TesisFlow.Modelo.DTOs;

namespace TesisFlow.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TarefasController : ControllerBase
    {
        private readonly TarefaConsultar _consultar;
        private readonly TarefaSalvar _salvar;
        private readonly TarefaExcluir _excluir;
        private readonly TarefaMeuDiaServico _meuDia;
        private readonly ProjetoAcessoService _acesso;

        public TarefasController(
            TarefaConsultar consultar,
            TarefaSalvar salvar,
            TarefaExcluir excluir,
            TarefaMeuDiaServico meuDia,
            ProjetoAcessoService acesso)
        {
            _consultar = consultar;
            _salvar = salvar;
            _excluir = excluir;
            _meuDia = meuDia;
            _acesso = acesso;
        }

        [HttpGet("buscar")]
        public async Task<IActionResult> Buscar([FromQuery] string termo)
        {
            if (string.IsNullOrWhiteSpace(termo) || termo.Length < 2)
                return Ok(new List<TarefaDTO>());

            var tarefas = await _consultar.BuscarAsync(termo.Trim(), UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("chave/{chave}")]
        public async Task<IActionResult> GetByChave(string chave)
        {
            var tarefa = await _consultar.ObterPorChaveAsync(chave, UsuarioAtual());
            if (tarefa == null) return NotFound();
            return Ok(tarefa);
        }

        [HttpGet("projeto/{projetoId}")]
        public async Task<IActionResult> GetByProjeto(int projetoId)
        {
            var tarefas = await _consultar.ObterPorProjetoAsync(projetoId, UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var tarefa = await _consultar.ObterPorIdAsync(id, UsuarioAtual());
            if (tarefa == null) return NotFound();
            return Ok(tarefa);
        }

        [HttpGet("sprint/{sprintId}")]
        public async Task<IActionResult> GetBySprint(int sprintId)
        {
            var tarefas = await _consultar.ObterPorSprintAsync(sprintId, UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("responsavel")]
        public async Task<IActionResult> GetByResponsavel()
        {
            var tarefas = await _consultar.ObterPorResponsavelAsync(UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            var tarefas = await _consultar.ObterParaDashboardAsync(UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("meu-dia")]
        public async Task<IActionResult> GetMeuDia()
        {
            var ids = await _meuDia.ObterIdsAsync(UsuarioAtual());
            return Ok(ids);
        }

        [HttpGet("meu-dia/tarefas")]
        public async Task<IActionResult> GetMeuDiaTarefas()
        {
            var tarefas = await _consultar.ObterPorMeuDiaAsync(UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpGet("lixeira")]
        public async Task<IActionResult> GetLixeira()
        {
            var tarefas = await _consultar.ListarLixeiraAsync(UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpPut("meu-dia/toggle")]
        public async Task<IActionResult> AlternarMeuDia([FromBody] TarefaMeuDiaToggleDTO dto)
        {
            var ativo = await _meuDia.AlternarAsync(dto.TarefaId, dto.UsuarioId);
            return Ok(new { ativo });
        }

        [HttpPost]
        public async Task<IActionResult> Post([FromBody] TarefaSalvarDTO dto)
        {
            try
            {
                var tarefa = await _salvar.CriarAsync(dto);
                // devolve a tarefa completa (projetoId, responsaveis, ordem...) para o cliente inserir no kanban sem novo GET
                var criada = await _consultar.ObterPorIdAsync(tarefa.Id, UsuarioAtual());
                return Ok(criada ?? (object)new { tarefa.Id, tarefa.Titulo, tarefa.Chave, tarefa.Status });
            }
            catch (KeyNotFoundException ex)
            {
                return BadRequest(new { mensagem = ex.Message });
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Put(int id, [FromBody] TarefaSalvarDTO dto)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                return Forbid();
            try
            {
                var tarefa = await _salvar.AtualizarAsync(id, dto);
                return Ok(new { tarefa.Id, tarefa.Titulo, tarefa.Chave, tarefa.Status });
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        [HttpPut("mover")]
        public async Task<IActionResult> Mover([FromBody] TarefaMoverDTO dto)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(dto.Id, UsuarioAtual()))
                return Forbid();
            await _salvar.MoverAsync(dto);
            return Ok();
        }

        [HttpPut("reordenar")]
        public async Task<IActionResult> Reordenar([FromBody] List<TarefaMoverDTO> itens)
        {
            if (!User.IsInRole("Admin"))
            {
                foreach (var i in itens)
                {
                    if (!await _acesso.PodeEditarTarefaAsync(i.Id, UsuarioAtual()))
                        return Forbid();
                }
            }
            await _salvar.ReordenarAsync(itens);
            return Ok();
        }

        [HttpGet("{id}/subtarefas")]
        public async Task<IActionResult> GetSubtarefas(int id)
        {
            var tarefas = await _consultar.ObterSubtarefasAsync(id, UsuarioAtual());
            return Ok(tarefas);
        }

        [HttpPost("{id}/duplicar")]
        public async Task<IActionResult> Duplicar(int id, [FromBody] TarefaDuplicarDTO dto)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                return Forbid();
            if (string.IsNullOrWhiteSpace(dto.Titulo))
                return BadRequest(new { mensagem = "Informe o título da tarefa." });

            try
            {
                var tarefa = await _salvar.DuplicarAsync(id, dto.Titulo, UsuarioAtual());
                return Ok(new { tarefa.Id, tarefa.Titulo, tarefa.Chave, tarefa.Status });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { mensagem = ex.Message });
            }
        }

        [HttpPut("em-massa/status")]
        public async Task<IActionResult> AlterarStatusEmMassa([FromBody] TarefaEmMassaDTO dto)
        {
            if (!User.IsInRole("Admin"))
            {
                foreach (var id in dto.Ids)
                {
                    if (!await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                        return Forbid();
                }
            }
            await _salvar.AlterarStatusEmMassaAsync(dto.Ids, (Modelo.Enums.StatusTarefa)dto.Valor, dto.UsuarioId ?? 0);
            return Ok();
        }

        [HttpPut("em-massa/data-entrega")]
        public async Task<IActionResult> AlterarDataEntregaEmMassa([FromBody] TarefaEmMassaDataEntregaDTO dto)
        {
            if (!User.IsInRole("Admin"))
            {
                foreach (var id in dto.Ids)
                {
                    if (!await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                        return Forbid();
                }
            }
            await _salvar.AlterarDataEntregaEmMassaAsync(dto.Ids, dto.DataEntrega, dto.UsuarioId ?? UsuarioAtual());
            return Ok();
        }

        [HttpPut("em-massa/prioridade")]
        public async Task<IActionResult> AlterarPrioridadeEmMassa([FromBody] TarefaEmMassaDTO dto)
        {
            if (!User.IsInRole("Admin"))
            {
                foreach (var id in dto.Ids)
                {
                    if (!await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                        return Forbid();
                }
            }
            await _salvar.AlterarPrioridadeEmMassaAsync(dto.Ids, (Modelo.Enums.PrioridadeTarefa)dto.Valor, dto.UsuarioId ?? 0);
            return Ok();
        }

        [HttpPost("em-massa/excluir")]
        public async Task<IActionResult> ExcluirEmMassa([FromBody] TarefaExcluirEmMassaDTO dto)
        {
            if (!User.IsInRole("Admin"))
            {
                foreach (var id in dto.Ids)
                {
                    if (!await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                        return Forbid();
                }
            }
            await _excluir.ExcluirEmMassaAsync(dto.Ids);
            return Ok();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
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

        [HttpPost("{id}/restaurar")]
        public async Task<IActionResult> Restaurar(int id)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                return Forbid();
            try
            {
                var tarefa = await _salvar.RestaurarAsync(id);
                return Ok(new { tarefa.Id, tarefa.Titulo, tarefa.Chave, tarefa.Status });
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        [HttpDelete("{id}/definitivo")]
        public async Task<IActionResult> ExcluirDefinitivo(int id)
        {
            if (!User.IsInRole("Admin") && !await _acesso.PodeEditarTarefaAsync(id, UsuarioAtual()))
                return Forbid();
            try
            {
                await _excluir.ExcluirDefinitivamenteAsync(id);
                return NoContent();
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
        }

        private int UsuarioAtual()
        {
            var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(idStr, out var id) ? id : 0;
        }
    }
}
