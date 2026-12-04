using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Core.Interfaces;
using TesisFlow.Modelo.DTOs;

namespace TesisFlow.Core.Servicos.Notificacoes
{
    public class NotificacaoServico
    {
        private readonly NotificacaoSalvar _salvar;
        private readonly INotificacaoDispatcher _dispatcher;
        private readonly ApplicationDbContextTesisFlow _context;

        public NotificacaoServico(NotificacaoSalvar salvar, INotificacaoDispatcher dispatcher, ApplicationDbContextTesisFlow context)
        {
            _salvar = salvar;
            _dispatcher = dispatcher;
            _context = context;
        }

        private static DateTime ComoUtc(DateTime data) =>
            data.Kind == DateTimeKind.Utc ? data : DateTime.SpecifyKind(data, DateTimeKind.Utc);

        public async Task<NotificacaoDTO> CriarENotificarAsync(string titulo, string? descricao, string tipo, string? link, int? targetUserId, int? tarefaId = null, int? projetoId = null)
        {
            var notificacao = await _salvar.CriarAsync(titulo, descricao, tipo, link, targetUserId, tarefaId, projetoId);

            int? tarefaStatus = null;
            string? projetoNome = null;

            if (tarefaId != null)
            {
                var tarefa = await _context.Tarefas.AsNoTracking()
                    .Where(t => t.Id == tarefaId)
                    .Select(t => new { t.Status, ProjetoNome = t.Projeto.Nome })
                    .FirstOrDefaultAsync();

                if (tarefa != null)
                {
                    tarefaStatus = (int)tarefa.Status;
                    projetoNome = tarefa.ProjetoNome;
                }
            }

            if (projetoNome == null && projetoId != null)
            {
                projetoNome = await _context.Projetos.AsNoTracking()
                    .Where(p => p.Id == projetoId)
                    .Select(p => p.Nome)
                    .FirstOrDefaultAsync();
            }

            var dto = new NotificacaoDTO
            {
                Id = notificacao.Id,
                Titulo = notificacao.Titulo,
                Descricao = notificacao.Descricao,
                Tipo = notificacao.Tipo,
                Link = notificacao.Link,
                Lida = notificacao.Lida,
                DataCriacao = ComoUtc(notificacao.DataCriacao),
                TargetUserId = notificacao.TargetUserId,
                TarefaId = notificacao.TarefaId,
                ProjetoId = notificacao.ProjetoId,
                ProjetoNome = projetoNome,
                TarefaStatus = tarefaStatus,
            };

            await _dispatcher.EnviarAsync(dto);

            return dto;
        }

        public async Task MarcarComoLidaAsync(int id)
        {
            await _salvar.MarcarComoLidaAsync(id);
        }

        public async Task MarcarComoNaoLidaAsync(int id)
        {
            await _salvar.MarcarComoNaoLidaAsync(id);
        }

        public async Task MarcarTodasComoLidasAsync(int usuarioId)
        {
            await _salvar.MarcarTodasComoLidasAsync(usuarioId);
        }

        public async Task MarcarTarefaComoLidaAsync(int tarefaId, int usuarioId)
        {
            await _salvar.MarcarTarefaComoLidaAsync(tarefaId, usuarioId);
        }
    }
}
