using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.ModeloConfiguracao
{
    public class CrmOpcaoEntityConfiguracao : IEntityTypeConfiguration<CrmOpcao>
    {
        public void Configure(EntityTypeBuilder<CrmOpcao> builder)
        {
            builder.ToTable("CrmOpcoes");

            builder.HasKey(c => c.Id);
            builder.Property(c => c.Categoria).IsRequired().HasMaxLength(50);
            builder.Property(c => c.Nome).IsRequired().HasMaxLength(200);

            builder.HasIndex(c => new { c.Categoria, c.Nome }).IsUnique();
        }
    }
}