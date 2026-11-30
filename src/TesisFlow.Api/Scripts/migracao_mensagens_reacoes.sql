CREATE TABLE IF NOT EXISTS `MensagemReacoes` (
  `Id` INT NOT NULL AUTO_INCREMENT,
  `MensagemId` INT NOT NULL,
  `UsuarioId` INT NOT NULL,
  `Emoji` VARCHAR(30) NOT NULL,
  `DataCriacao` DATETIME NOT NULL,
  `Ativo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`Id`),
  UNIQUE INDEX `IX_MensagemReacoes_MensagemId_UsuarioId` (`MensagemId`, `UsuarioId`),
  INDEX `IX_MensagemReacoes_UsuarioId` (`UsuarioId`)
) ENGINE=InnoDB;
