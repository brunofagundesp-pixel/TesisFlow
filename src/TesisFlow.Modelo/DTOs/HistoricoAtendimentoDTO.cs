namespace TesisFlow.Modelo.DTOs
{
    public class HistoricoAtendimentoDTO
    {
        public int Id { get; set; }
        public int AtendimentoId { get; set; }
        public string Campo { get; set; } = string.Empty;
        public string? ValorAntigo { get; set; }
        public string? ValorNovo { get; set; }
        public int UsuarioId { get; set; }
        public string UsuarioNome { get; set; } = string.Empty;
        public DateTime DataCriacao { get; set; }
    }

    public class HistoricoAtendimentoSalvarDTO
    {
        public int AtendimentoId { get; set; }
        public string Campo { get; set; } = string.Empty;
        public string? ValorAntigo { get; set; }
        public string? ValorNovo { get; set; }
        public int UsuarioId { get; set; }
    }
}
