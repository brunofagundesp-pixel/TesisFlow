-- Atividade no atendimento do colégio: comentários + histórico.
-- Executado automaticamente no start da API (Program.cs -> MigrarAtendimentoAtividadeAsync).
-- Este script é o equivalente manual, para rodar em bancos sem a versão nova da API.

ALTER TABLE `Comentarios` MODIFY COLUMN `TarefaId` INT NULL;
ALTER TABLE `Comentarios` ADD COLUMN `AtendimentoId` INT NULL;
ALTER TABLE `Comentarios` ADD INDEX `IX_Comentarios_AtendimentoId` (`AtendimentoId`);

CREATE TABLE IF NOT EXISTS `ComentarioVisualizacoes` (
  `Id` INT NOT NULL AUTO_INCREMENT,
  `ComentarioId` INT NOT NULL,
  `UsuarioId` INT NOT NULL,
  `DataCriacao` DATETIME NOT NULL,
  `DataAtualizacao` DATETIME NULL,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`Id`),
  UNIQUE INDEX `IX_ComentarioVisualizacoes_ComentarioUsuario` (`ComentarioId`, `UsuarioId`)
);

CREATE TABLE IF NOT EXISTS `HistoricoAtendimentos` (
  `Id` INT NOT NULL AUTO_INCREMENT,
  `AtendimentoId` INT NOT NULL,
  `Campo` VARCHAR(100) NOT NULL,
  `ValorAntigo` VARCHAR(500) NULL,
  `ValorNovo` VARCHAR(500) NULL,
  `UsuarioId` INT NOT NULL,
  `UsuarioNome` VARCHAR(200) NOT NULL DEFAULT '',
  `DataCriacao` DATETIME NOT NULL,
  `DataAtualizacao` DATETIME NULL,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`Id`),
  KEY `IX_HistoricoAtendimentos_AtendimentoId` (`AtendimentoId`)
);
