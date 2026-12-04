namespace TesisFlow.Modelo.Entidades
{
    public class Notificacao : EntidadeBase
    {
        public required string Titulo { get; set; }
        public string? Descricao { get; set; }
        public required string Tipo { get; set; }
        public string? Link { get; set; }
        public bool Lida { get; set; }
        public int? TargetUserId { get; set; }
        public int? TarefaId { get; set; }
        public int? ProjetoId { get; set; }

        public Tarefa? Tarefa { get; set; }
        public Projeto? Projeto { get; set; }
    }
}
