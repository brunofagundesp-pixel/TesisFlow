namespace TesisFlow.Modelo.DTOs
{
    public class ChecklistItemDTO
    {
        public int Id { get; set; }
        public int TarefaId { get; set; }
        public string Texto { get; set; } = string.Empty;
        public bool Concluido { get; set; }
        public int Ordem { get; set; }
        public DateTime DataCriacao { get; set; }
    }
}