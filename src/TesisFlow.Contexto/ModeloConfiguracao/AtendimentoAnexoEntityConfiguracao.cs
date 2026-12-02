using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.ModeloConfiguracao
{
    public class AtendimentoAnexoEntityConfiguracao : IEntityTypeConfiguration<AtendimentoAnexo>
    {
        public void Configure(EntityTypeBuilder<AtendimentoAnexo> builder)
        {
            builder.ToTable("AtendimentoAnexos");

            builder.HasKey(a => a.Id);
            builder.Property(a => a.NomeArquivo).IsRequired().HasMaxLength(300);
            builder.Property(a => a.Caminho).IsRequired().HasMaxLength(500);
            builder.Property(a => a.Tipo).HasMaxLength(100);

            builder.HasIndex(a => a.AtendimentoId);
        }
    }
}