namespace TesisFlow.Modelo.Entidades
{
    public class HistoricoAtendimento : EntidadeBase
    {
        public int AtendimentoId { get; set; }
        public required string Campo { get; set; }
        public string? ValorAntigo { get; set; }
        public string? ValorNovo { get; set; }
        public int UsuarioId { get; set; }
        public string UsuarioNome { get; set; } = string.Empty;

        public Usuario? Usuario { get; set; }
    }
}
