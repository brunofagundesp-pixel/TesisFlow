namespace TesisFlow.Core.Servicos.Tarefas
{
    /// <summary>
    /// Janela do dia atual no fuso de São Paulo, convertida para UTC, formato em que a data de entrega é gravada.
    /// </summary>
    internal static class MeuDiaPeriodo
    {
        private static readonly TimeZoneInfo FusoSaoPaulo = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");

        public static DateTime InicioHojeUtc => InicioDoDiaUtc(DateTime.UtcNow);

        public static DateTime FimHojeUtc => InicioDoDiaUtc(DateTime.UtcNow.AddDays(1));

        public static bool DataEntregaEhHoje(DateTime dataEntrega)
        {
            var utc = dataEntrega.Kind == DateTimeKind.Utc ? dataEntrega : DateTime.SpecifyKind(dataEntrega, DateTimeKind.Utc);
            return utc >= InicioHojeUtc && utc < FimHojeUtc;
        }

        private static DateTime InicioDoDiaUtc(DateTime agoraUtc)
        {
            var agoraLocal = TimeZoneInfo.ConvertTimeFromUtc(agoraUtc, FusoSaoPaulo);
            var inicioLocal = new DateTime(agoraLocal.Year, agoraLocal.Month, agoraLocal.Day, 0, 0, 0, DateTimeKind.Unspecified);
            return TimeZoneInfo.ConvertTimeToUtc(inicioLocal, FusoSaoPaulo);
        }
    }
}
