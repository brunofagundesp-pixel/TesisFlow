using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.ModeloConfiguracao
{
    public class ChecklistItemEntityConfiguracao : IEntityTypeConfiguration<ChecklistItem>
    {
        public void Configure(EntityTypeBuilder<ChecklistItem> builder)
        {
            builder.ToTable("ChecklistItens");

            builder.HasKey(c => c.Id);
            builder.Property(c => c.Texto).IsRequired().HasMaxLength(500);
            builder.Property(c => c.Concluido).IsRequired();
            builder.Property(c => c.Ordem).HasDefaultValue(0);

            builder.HasOne(c => c.Tarefa)
                .WithMany()
                .HasForeignKey(c => c.TarefaId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasIndex(c => c.TarefaId);
        }
    }
}