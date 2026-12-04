-- ============================================================
-- Script: 34-criar-checklist-itens.sql
-- Objetivo: Tabela de itens de checklist vinculados a uma tarefa
-- ============================================================

USE TesisFlowDB;

CREATE TABLE IF NOT EXISTS ChecklistItens (
    Id              INT             NOT NULL AUTO_INCREMENT,
    TarefaId        INT             NOT NULL,
    Texto           VARCHAR(500)    NOT NULL,
    Concluido       TINYINT(1)      NOT NULL DEFAULT 0,
    Ordem           INT             NOT NULL DEFAULT 0,
    DataCriacao     DATETIME        NOT NULL,
    DataAtualizacao DATETIME        NULL,
    Ativo           TINYINT(1)      NOT NULL DEFAULT 1,
    PRIMARY KEY (Id),
    INDEX IX_ChecklistItens_TarefaId (TarefaId),
    CONSTRAINT FK_ChecklistItens_Tarefas_TarefaId
        FOREIGN KEY (TarefaId) REFERENCES Tarefas(Id)
        ON DELETE CASCADE
) ENGINE=InnoDB;
