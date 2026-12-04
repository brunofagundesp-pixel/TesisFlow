using TesisFlow.Modelo.Enums;

namespace TesisFlow.Modelo.Entidades
{
    public class ChecklistItem : EntidadeBase
    {
        public int TarefaId { get; set; }
        public required string Texto { get; set; }
        public bool Concluido { get; set; }
        public int Ordem { get; set; }

        public Tarefa Tarefa { get; set; } = null!;
    }
}