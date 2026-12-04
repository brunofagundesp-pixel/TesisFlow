using Microsoft.EntityFrameworkCore;
using TesisFlow.Contexto.ModeloConfiguracao;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.Contextos
{
    public class ApplicationDbContextTesisFlow : DbContext
    {
        public ApplicationDbContextTesisFlow(DbContextOptions<ApplicationDbContextTesisFlow> options)
            : base(options)
        {
        }

        public DbSet<Usuario> Usuarios { get; set; } = null!;
        public DbSet<Projeto> Projetos { get; set; } = null!;
        public DbSet<ProjetoMembro> ProjetoMembros { get; set; } = null!;
        public DbSet<Sprint> Sprints { get; set; } = null!;
        public DbSet<Tarefa> Tarefas { get; set; } = null!;
        public DbSet<Categoria> Categorias { get; set; } = null!;
        public DbSet<TarefaResponsavel> TarefaResponsaveis { get; set; } = null!;
        public DbSet<TarefaMeuDia> TarefasMeuDia { get; set; } = null!;
        public DbSet<ChecklistItem> ChecklistItens { get; set; } = null!;
        public DbSet<Anexo> Anexos { get; set; } = null!;
        public DbSet<HistoricoTarefa> HistoricoTarefas { get; set; } = null!;
        public DbSet<HistoricoAtendimento> HistoricoAtendimentos { get; set; } = null!;
        public DbSet<ComentarioReacao> ComentarioReacoes { get; set; } = null!;
        public DbSet<Comentario> Comentarios { get; set; } = null!;
        public DbSet<ComentarioVisualizacao> ComentarioVisualizacoes { get; set; } = null!;
        public DbSet<QuadroConfiguracao> QuadroConfiguracoes { get; set; } = null!;
        public DbSet<Notificacao> Notificacoes { get; set; } = null!;
        public DbSet<Mensagem> Mensagens { get; set; } = null!;
        public DbSet<GrupoChat> GrupoChats { get; set; } = null!;
        public DbSet<GrupoChatParticipante> GrupoChatParticipantes { get; set; } = null!;
        public DbSet<MensagemLeitura> MensagemLeituras { get; set; } = null!;
        public DbSet<MensagemReacao> MensagemReacoes { get; set; } = null!;
        public DbSet<ColegioNota> ColegioNotas { get; set; } = null!;
        public DbSet<Atendimento> Atendimentos { get; set; } = null!;
        public DbSet<Contato> Contatos { get; set; } = null!;
        public DbSet<EscolaCrm> EscolasCrm { get; set; } = null!;
        public DbSet<EscolaCrmHistorico> EscolasCrmHistorico { get; set; } = null!;
        public DbSet<AtendimentoAnexo> AtendimentoAnexos { get; set; } = null!;
        public DbSet<CrmOpcao> CrmOpcoes { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.ApplyConfiguration(new UsuarioEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ProjetoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ProjetoMembroEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new SprintEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new TarefaEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new CategoriaEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ComentarioEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ComentarioVisualizacaoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new TarefaResponsavelEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new TarefaMeuDiaEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ChecklistItemEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new AnexoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ComentarioReacaoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new QuadroConfiguracaoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new NotificacaoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new MensagemEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new GrupoChatEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new GrupoChatParticipanteEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new MensagemLeituraEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new MensagemReacaoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ColegioNotaEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new AtendimentoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new ContatoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new EscolaCrmEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new EscolaCrmHistoricoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new AtendimentoAnexoEntityConfiguracao());
            modelBuilder.ApplyConfiguration(new CrmOpcaoEntityConfiguracao());
        }

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            foreach (var entry in ChangeTracker.Entries<EntidadeBase>())
            {
                if (entry.State == EntityState.Added)
                {
                    entry.Entity.DataCriacao = DateTime.UtcNow;
                }
                else if (entry.State == EntityState.Modified)
                {
                    entry.Entity.DataAtualizacao = DateTime.UtcNow;
                }
            }

            return base.SaveChangesAsync(cancellationToken);
        }
    }
}
