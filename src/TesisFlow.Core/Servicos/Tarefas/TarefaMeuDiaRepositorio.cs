using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Core.Interfaces;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Core.Servicos.Tarefas
{
    public class TarefaMeuDiaRepositorio : ITarefaMeuDiaRepositorio
    {
        private readonly ApplicationDbContextTesisFlow _context;

        public TarefaMeuDiaRepositorio(ApplicationDbContextTesisFlow context)
        {
            _context = context;
        }

        public async Task<IEnumerable<int>> ObterIdsAsync(int usuarioId)
        {
            var hoje = DateTime.Today;

            var explicitos = await _context.TarefasMeuDia
                .Where(td => td.UsuarioId == usuarioId && td.Ativo && td.Data == hoje)
                .Select(td => td.TarefaId)
                .ToListAsync();

            // tarefas com data de entrega hoje entram no Meu dia automaticamente, mas só as do próprio usuário
            var automaticos = await _context.Tarefas
                .Where(t => t.Ativo && t.DataEntrega != null
                    && t.DataEntrega >= MeuDiaPeriodo.InicioHojeUtc && t.DataEntrega < MeuDiaPeriodo.FimHojeUtc)
                .Where(t => t.TarefaResponsaveis.Any(tr => tr.UsuarioId == usuarioId))
                .Where(t => !_context.TarefasMeuDia.Any(td => td.TarefaId == t.Id && td.UsuarioId == usuarioId && td.Data == hoje && !td.Ativo))
                .Select(t => t.Id)
                .ToListAsync();

            return explicitos.Union(automaticos).Distinct();
        }

        public async Task<bool> AlternarAsync(int tarefaId, int usuarioId)
        {
            var hoje = DateTime.Today;
            var registro = await _context.TarefasMeuDia
                .FirstOrDefaultAsync(td => td.TarefaId == tarefaId && td.UsuarioId == usuarioId);

            var explicitoAtivo = registro != null && registro.Ativo && registro.Data == hoje;
            var removidoHoje = registro != null && !registro.Ativo && registro.Data == hoje;
            var venceHoje = await VenceHojeAsync(tarefaId, usuarioId);

            // tarefas com entrega hoje entram no Meu dia sozinhas; o registro inativo do dia representa o "remover"
            var estaNoMeuDia = explicitoAtivo || (venceHoje && !removidoHoje);

            if (registro == null)
            {
                _context.TarefasMeuDia.Add(new TarefaMeuDia
                {
                    TarefaId = tarefaId,
                    UsuarioId = usuarioId,
                    Data = hoje,
                    Ativo = !estaNoMeuDia
                });
            }
            else
            {
                registro.Data = hoje;
                registro.Ativo = !estaNoMeuDia;
            }

            await _context.SaveChangesAsync();
            return !estaNoMeuDia;
        }

        private async Task<bool> VenceHojeAsync(int tarefaId, int usuarioId)
        {
            var tarefa = await _context.Tarefas
                .Where(t => t.Id == tarefaId)
                .Select(t => new
                {
                    t.DataEntrega,
                    SouResponsavel = t.TarefaResponsaveis.Any(tr => tr.UsuarioId == usuarioId)
                })
                .FirstOrDefaultAsync();

            return tarefa?.DataEntrega != null
                && tarefa.SouResponsavel
                && MeuDiaPeriodo.DataEntregaEhHoje(tarefa.DataEntrega.Value);
        }
    }
}
