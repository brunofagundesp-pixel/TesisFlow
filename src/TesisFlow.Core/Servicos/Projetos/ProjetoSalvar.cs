using TesisFlow.Core.Interfaces;
using TesisFlow.Contexto.Contextos;
using TesisFlow.Modelo.Entidades;
using TesisFlow.Core.Servicos.Notificacoes;

namespace TesisFlow.Core.Servicos.Projetos
{
    public class ProjetoSalvar
    {
        private readonly IProjetoRepositorio _repositorio;
        private readonly IUsuarioRepositorio _usuarioRepositorio;
        private readonly ApplicationDbContextTesisFlow _context;
        private readonly NotificacaoServico _notificacaoServico;

        public ProjetoSalvar(IProjetoRepositorio repositorio, IUsuarioRepositorio usuarioRepositorio, ApplicationDbContextTesisFlow context, NotificacaoServico notificacaoServico)
        {
            _repositorio = repositorio;
            _usuarioRepositorio = usuarioRepositorio;
            _context = context;
            _notificacaoServico = notificacaoServico;
        }

        public async Task<Projeto> CriarAsync(string nome, string? descricao, string? cor, string? icone, int liderId)
        {
            var lider = await _usuarioRepositorio.ObterPorIdAsync(liderId)
                ?? throw new KeyNotFoundException("Líder não encontrado.");

            var projeto = new Projeto
            {
                Nome = nome,
                Descricao = descricao,
                Cor = cor ?? "#ff8615",
                Icone = icone,
                LiderId = liderId
            };

            var projetoSalvo = await _repositorio.AdicionarAsync(projeto);

            await _context.Categorias.AddRangeAsync(CategoriasPadrao(projetoSalvo.Id));
            await _context.SaveChangesAsync();

            return projetoSalvo;
        }

        private static List<Categoria> CategoriasPadrao(int projetoId) => new()
        {
            new Categoria { Nome = "Tarefa", Icone = "task_alt", Cor = "#ff8615", ProjetoId = projetoId },
            new Categoria { Nome = "Bug", Icone = "bug_report", Cor = "#ef4444", ProjetoId = projetoId },
            new Categoria { Nome = "Melhoria", Icone = "auto_awesome", Cor = "#f59e0b", ProjetoId = projetoId },
            new Categoria { Nome = "Historia", Icone = "auto_stories", Cor = "#3d81f4", ProjetoId = projetoId },
        };

        public async Task<Projeto> AtualizarAsync(int id, string nome, string? descricao, string? cor, string? icone, int liderId)
        {
            var projeto = await _repositorio.ObterPorIdAsync(id)
                ?? throw new KeyNotFoundException("Projeto não encontrado.");

            projeto.Nome = nome;
            projeto.Descricao = descricao;
            projeto.Cor = cor;
            projeto.Icone = icone;
            projeto.LiderId = liderId;

            return await _repositorio.AtualizarAsync(projeto);
        }

        public async Task AdicionarMembroAsync(int projetoId, string email)
        {
            var usuario = await _usuarioRepositorio.ObterPorEmailAsync(email)
                ?? throw new KeyNotFoundException("Usuario nao encontrado.");

            var projeto = await _repositorio.ObterPorIdAsync(projetoId)
                ?? throw new KeyNotFoundException("Projeto não encontrado.");

            await _repositorio.AdicionarMembroAsync(projetoId, usuario.Id);

            await _notificacaoServico.CriarENotificarAsync(
                titulo: $"Convite para o projeto {projeto.Nome}",
                descricao: $"Você foi convidado para participar do projeto {projeto.Nome}. Aceite para começar a colaborar.",
                tipo: "convite",
                link: $"/projetos/{projetoId}/configuracoes",
                targetUserId: usuario.Id,
                projetoId: projetoId);
        }

        public async Task<int> AdicionarMembrosAsync(int projetoId, IEnumerable<int> usuarioIds)
        {
            var convidados = 0;
            foreach (var usuarioId in usuarioIds.Distinct())
            {
                var usuario = await _usuarioRepositorio.ObterPorIdAsync(usuarioId);
                if (usuario == null || !usuario.Ativo) continue;
                await AdicionarMembroAsync(projetoId, usuario.Email);
                convidados++;
            }
            return convidados;
        }

        public async Task AceitarConviteAsync(int projetoId, int usuarioId)
        {
            await _repositorio.AceitarConviteAsync(projetoId, usuarioId);
        }

        public async Task RecusarConviteAsync(int projetoId, int usuarioId)
        {
            await _repositorio.RecusarConviteAsync(projetoId, usuarioId);
        }
    }
}
