-- ============================================================
-- Script: 32-indices-performance-tarefas.sql
-- Objetivo: Indices para as queries mais frequentes de tarefas
-- ============================================================

USE u292823232_tesisflowdb;

-- ProjetoMembros: acelera a subquery de controle de acesso (PodeVer)
-- WHERE UsuarioId = ? AND Ativo = 1 AND Status = 'Aceito'
CREATE INDEX IF NOT EXISTS IX_ProjetoMembros_UsuarioId_Ativo_Status
    ON ProjetoMembros (UsuarioId, Ativo, Status);

-- Tarefas: acelera ObterPorResponsavel via TarefaResponsaveis + Tarefas.Ativo
CREATE INDEX IF NOT EXISTS IX_Tarefas_ProjetoId_Ativo
    ON Tarefas (ProjetoId, Ativo);

-- HistoricoTarefas: acelera leitura de historico por tarefa
-- (já existe IX_HistoricoTarefas_TarefaId, mas sem UsuarioId para notificações)
CREATE INDEX IF NOT EXISTS IX_HistoricoTarefas_UsuarioId
    ON HistoricoTarefas (UsuarioId);

-- TarefasMeuDia: acelera a subquery WHERE TarefaId = ? AND UsuarioId = ? AND Ativo = 1 AND Data = ?
CREATE INDEX IF NOT EXISTS IX_TarefasMeuDia_UsuarioId_Data_Ativo
    ON TarefasMeuDia (UsuarioId, Data, Ativo);
