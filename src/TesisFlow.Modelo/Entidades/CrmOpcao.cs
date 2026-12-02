namespace TesisFlow.Modelo.Entidades
{
    public class CrmOpcao : EntidadeBase
    {
        public string Categoria { get; set; } = string.Empty; // TipoInteracao, Canal, ResultadoContato
        public string Nome { get; set; } = string.Empty;
    }
}