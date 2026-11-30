namespace TesisFlow.Modelo.Entidades
{
    public class MensagemReacao
    {
        public int Id { get; set; }
        public int MensagemId { get; set; }
        public int UsuarioId { get; set; }
        public required string Emoji { get; set; }
        public DateTime DataCriacao { get; set; } = DateTime.UtcNow;
        public bool Ativo { get; set; } = true;
        public Mensagem Mensagem { get; set; } = null!;
        public Usuario Usuario { get; set; } = null!;
    }
}
