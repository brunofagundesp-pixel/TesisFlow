namespace TesisFlow.Modelo.Entidades
{
    public class AtendimentoAnexo : EntidadeBase
    {
        public int AtendimentoId { get; set; }
        public required string NomeArquivo { get; set; }
        public required string Caminho { get; set; }
        public string Tipo { get; set; } = "application/octet-stream";
        public long Tamanho { get; set; }
        public int UsuarioId { get; set; }
    }
}