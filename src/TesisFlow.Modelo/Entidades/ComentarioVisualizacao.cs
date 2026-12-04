namespace TesisFlow.Modelo.Entidades
{
    /// <summary>
    /// Marca que um usuário já viu um comentário na caixa de entrada ("Para você").
    /// </summary>
    public class ComentarioVisualizacao : EntidadeBase
    {
        public int ComentarioId { get; set; }
        public int UsuarioId { get; set; }
    }
}
