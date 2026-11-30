using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TesisFlow.Modelo.Entidades;

namespace TesisFlow.Contexto.ModeloConfiguracao
{
    public class MensagemReacaoEntityConfiguracao : IEntityTypeConfiguration<MensagemReacao>
    {
        public void Configure(EntityTypeBuilder<MensagemReacao> builder)
        {
            builder.ToTable("MensagemReacoes");
            builder.HasKey(r => r.Id);
            builder.Property(r => r.Emoji).HasMaxLength(30).IsRequired();
            builder.HasIndex(r => new { r.MensagemId, r.UsuarioId }).IsUnique();
            builder.HasOne(r => r.Mensagem).WithMany().HasForeignKey(r => r.MensagemId).OnDelete(DeleteBehavior.Cascade);
            builder.HasOne(r => r.Usuario).WithMany().HasForeignKey(r => r.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        }
    }
}
