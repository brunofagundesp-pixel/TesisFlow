using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.ModeloConfiguracao
{
    public class ComentarioVisualizacaoEntityConfiguracao : IEntityTypeConfiguration<ComentarioVisualizacao>
    {
        public void Configure(EntityTypeBuilder<ComentarioVisualizacao> builder)
        {
            builder.ToTable("ComentarioVisualizacoes");

            builder.HasKey(v => v.Id);
            builder.Property(v => v.ComentarioId).IsRequired();
            builder.Property(v => v.UsuarioId).IsRequired();

            builder.HasIndex(v => new { v.ComentarioId, v.UsuarioId }).IsUnique();
        }
    }
}
