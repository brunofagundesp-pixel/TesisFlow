-- ============================================================
-- Script: 33-seed-200-tarefas-teste.sql
-- Objetivo: Inserir 200 tarefas de teste para validar
--           performance e limites do sistema
-- Projetos: 100 (TesisFlow → TES), 101 (App Mobile → AM),
--           102 (Site Institucional → SI)
-- Usuários: 1, 2, 3, 4, 5
-- Status:   1=Backlog, 2=Fazer, 3=Andamento, 4=Revisao,
--           5=Feito, 6=Cancelado
-- Prioridade: 1=Baixa, 2=Media, 3=Alta, 4=Critica
-- IDs a partir de 200 (longe dos existentes)
-- Chaves a partir de TES-20, AM-10, SI-10
-- ============================================================

USE TesisFlowDB;

-- ============================================================
-- Garantir que os membros dos projetos existem
-- ============================================================
INSERT IGNORE INTO ProjetoMembros (ProjetoId, UsuarioId, Papel, Status, DataCriacao, Ativo) VALUES
(100, 4, 2, 1, NOW(), 1),
(100, 5, 2, 1, NOW(), 1),
(101, 3, 2, 1, NOW(), 1),
(101, 4, 2, 1, NOW(), 1),
(102, 1, 2, 1, NOW(), 1),
(102, 4, 2, 1, NOW(), 1),
(102, 5, 2, 1, NOW(), 1);

-- ============================================================
-- Projeto 100 (TesisFlow — TES): 80 tarefas, TES-20 a TES-99
-- ============================================================
INSERT INTO Tarefas (Id, Titulo, Chave, Descricao, Status, Prioridade, Tipo, Ordem, ProjetoId, CriadorId, DataCriacao, DataAtualizacao, Ativo) VALUES
(200, 'Implementar autenticação 2FA', 'TES-20', 'Adicionar segundo fator de autenticação via TOTP', 2, 3, 0, 0, 100, 1, NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 1 DAY, 1),
(201, 'Corrigir paginação de comentários', 'TES-21', 'Comentários não carregam página 2 corretamente', 2, 4, 0, 1, 100, 1, NOW() - INTERVAL 29 DAY, NOW() - INTERVAL 1 DAY, 1),
(202, 'Adicionar filtro por período no kanban', 'TES-22', 'Filtrar tarefas por data de criação e entrega', 1, 2, 0, 2, 100, 1, NOW() - INTERVAL 28 DAY, NOW() - INTERVAL 1 DAY, 1),
(203, 'Melhorar responsividade do sidebar', 'TES-23', 'Sidebar quebra em telas menores que 1024px', 3, 2, 0, 3, 100, 2, NOW() - INTERVAL 27 DAY, NOW() - INTERVAL 1 DAY, 1),
(204, 'Exportar tarefas para CSV', 'TES-24', 'Permitir exportação da lista de tarefas do projeto', 1, 2, 0, 4, 100, 1, NOW() - INTERVAL 26 DAY, NOW() - INTERVAL 1 DAY, 1),
(205, 'Integração com Slack', 'TES-25', 'Enviar notificações de tarefas para canais do Slack', 1, 3, 0, 5, 100, 1, NOW() - INTERVAL 25 DAY, NOW() - INTERVAL 1 DAY, 1),
(206, 'Corrigir ordenação por prioridade', 'TES-26', 'Ordenação reversa quando prioridade muda', 2, 3, 0, 6, 100, 2, NOW() - INTERVAL 24 DAY, NOW() - INTERVAL 1 DAY, 1),
(207, 'Histórico de alterações de tarefa', 'TES-27', 'Registrar e exibir todas as mudanças feitas numa tarefa', 3, 2, 0, 7, 100, 1, NOW() - INTERVAL 23 DAY, NOW() - INTERVAL 1 DAY, 1),
(208, 'Adicionar campo de estimativa de tempo', 'TES-28', 'Campo para horas estimadas por tarefa', 1, 1, 0, 8, 100, 1, NOW() - INTERVAL 22 DAY, NOW() - INTERVAL 1 DAY, 1),
(209, 'Melhorar busca global', 'TES-29', 'Busca precisa retornar tarefas, projetos e comentários', 3, 3, 0, 9, 100, 2, NOW() - INTERVAL 21 DAY, NOW() - INTERVAL 1 DAY, 1),
(210, 'Corrigir bug de drag-drop em mobile', 'TES-30', 'Drag-drop não funciona em touch no iOS Safari', 2, 4, 0, 10, 100, 1, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 1 DAY, 1),
(211, 'Implementar dark mode', 'TES-31', 'Tema escuro completo para toda a interface', 1, 2, 0, 11, 100, 1, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 1 DAY, 1),
(212, 'Relatório de produtividade por usuário', 'TES-32', 'Gráfico de tarefas concluídas por período', 1, 2, 0, 12, 100, 1, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 1 DAY, 1),
(213, 'Adicionar menções em descrições', 'TES-33', 'Suporte a @menção no editor de descrição de tarefa', 3, 2, 0, 13, 100, 2, NOW() - INTERVAL 17 DAY, NOW() - INTERVAL 1 DAY, 1),
(214, 'Webhook de integração externa', 'TES-34', 'Endpoint para receber eventos de sistemas externos', 1, 3, 0, 14, 100, 1, NOW() - INTERVAL 16 DAY, NOW() - INTERVAL 1 DAY, 1),
(215, 'Revisão de acessibilidade WCAG', 'TES-35', 'Conformidade com WCAG 2.1 AA', 1, 2, 0, 15, 100, 1, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 1 DAY, 1),
(216, 'Cache de chamadas frequentes', 'TES-36', 'Redis para cachear listas de projetos e usuários', 3, 3, 0, 0, 100, 1, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 1 DAY, 1),
(217, 'Log centralizado de erros', 'TES-37', 'Integrar Serilog com Seq para observabilidade', 4, 2, 0, 1, 100, 1, NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 1 DAY, 1),
(218, 'Corrigir timeout na criação de sprints', 'TES-38', 'Criação de sprint trava após 30s', 2, 4, 0, 2, 100, 2, NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 1 DAY, 1),
(219, 'Adicionar avatares de equipe no kanban', 'TES-39', 'Exibir fotos dos responsáveis nos cards', 3, 1, 0, 3, 100, 1, NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 1 DAY, 1),
(220, 'Remover dependência do jQuery', 'TES-40', 'Migrar scripts legados para TypeScript puro', 1, 2, 0, 4, 100, 1, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, 1),
(221, 'Pipeline de deploy automático', 'TES-41', 'GitHub Actions para deploy em produção', 5, 3, 0, 0, 100, 1, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 30 DAY, 1),
(222, 'Configurar ambiente de staging', 'TES-42', 'Espelho do produção para testes de QA', 5, 3, 0, 1, 100, 1, NOW() - INTERVAL 55 DAY, NOW() - INTERVAL 25 DAY, 1),
(223, 'Monitoramento de uptime', 'TES-43', 'UptimeRobot para alertas de indisponibilidade', 5, 2, 0, 2, 100, 2, NOW() - INTERVAL 50 DAY, NOW() - INTERVAL 20 DAY, 1),
(224, 'Atualizar dependências NPM', 'TES-44', 'Atualizar pacotes com vulnerabilidades conhecidas', 5, 3, 0, 3, 100, 1, NOW() - INTERVAL 45 DAY, NOW() - INTERVAL 15 DAY, 1),
(225, 'Documentar arquitetura do sistema', 'TES-45', 'Diagrama de componentes e fluxo de dados', 5, 1, 0, 4, 100, 1, NOW() - INTERVAL 40 DAY, NOW() - INTERVAL 10 DAY, 1),
(226, 'Testes de carga com k6', 'TES-46', 'Validar comportamento sob 500 usuários simultâneos', 4, 3, 0, 0, 100, 1, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, 1),
(227, 'Migração para .NET 9', 'TES-47', 'Atualizar todos os projetos para .NET 9', 5, 3, 0, 5, 100, 1, NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 30 DAY, 1),
(228, 'Corrigir CORS em produção', 'TES-48', 'Headers CORS incorretos causando erros no mobile', 2, 4, 0, 5, 100, 2, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 1 DAY, 1),
(229, 'Implementar rate limiting', 'TES-49', 'Limitar requisições por IP para prevenir abuso', 1, 3, 0, 6, 100, 1, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 1 DAY, 1),
(230, 'Revisão de segurança OWASP', 'TES-50', 'Checklist OWASP Top 10 aplicado', 3, 4, 0, 7, 100, 1, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 1 DAY, 1),
(231, 'Adicionar campo de categoria em tarefas', 'TES-51', 'Categorias personalizadas por projeto', 5, 2, 0, 8, 100, 1, NOW() - INTERVAL 70 DAY, NOW() - INTERVAL 20 DAY, 1),
(232, 'Corrigir notificação duplicada', 'TES-52', 'Usuário recebe a mesma notificação 2x', 2, 3, 0, 9, 100, 2, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 1 DAY, 1),
(233, 'Suporte a markdown em comentários', 'TES-53', 'Renderizar formatação markdown nos comentários', 3, 2, 0, 10, 100, 1, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 1 DAY, 1),
(234, 'Adicionar atalhos de teclado', 'TES-54', 'Atalhos para criar tarefa, buscar e navegar', 1, 1, 0, 11, 100, 1, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 1 DAY, 1),
(235, 'Corrigir data de entrega no fuso correto', 'TES-55', 'Datas aparecem com 3h de diferença', 2, 3, 0, 12, 100, 2, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 1 DAY, 1),
(236, 'Suporte a sub-tarefas', 'TES-56', 'Criar tarefas filhas vinculadas a uma tarefa pai', 1, 2, 0, 13, 100, 1, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 1 DAY, 1),
(237, 'Lazy loading de imagens no dashboard', 'TES-57', 'Reduzir tempo de carregamento inicial', 3, 2, 0, 14, 100, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(238, 'Adicionar filtro por responsável no sprint', 'TES-58', 'Ver apenas tarefas do usuário selecionado', 1, 2, 0, 15, 100, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(239, 'Corrigir contagem de tarefas no sidebar', 'TES-59', 'Contador não atualiza após mover tarefa', 2, 2, 0, 16, 100, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(240, 'Implementar board de roadmap', 'TES-60', 'Visualização de roadmap por trimestre', 1, 3, 0, 17, 100, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(241, 'Adicionar suporte a emojis em títulos', 'TES-61', 'Permitir emojis nos títulos de tarefa e projeto', 3, 1, 0, 18, 100, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(242, 'Corrigir logout em múltiplas abas', 'TES-62', 'Logout não propaga para outras abas abertas', 2, 3, 0, 19, 100, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(243, 'Melhorar feedback de carregamento', 'TES-63', 'Adicionar skeletons nos lugares de spinner genérico', 3, 1, 0, 20, 100, 1, NOW() - INTERVAL 2 DAY, NOW(), 1),
(244, 'Corrigir print do kanban', 'TES-64', 'Layout do kanban quebra ao imprimir via Ctrl+P', 1, 1, 0, 21, 100, 1, NOW() - INTERVAL 2 DAY, NOW(), 1),
(245, 'Suporte a múltiplos idiomas (i18n)', 'TES-65', 'Internacionalização para PT, EN e ES', 1, 2, 0, 22, 100, 1, NOW() - INTERVAL 3 DAY, NOW(), 1),
(246, 'Corrigir erro ao arquivar projeto', 'TES-66', 'Projeto arquivado ainda aparece na lista ativa', 2, 3, 0, 23, 100, 2, NOW() - INTERVAL 3 DAY, NOW(), 1),
(247, 'Adicionar gráfico burndown', 'TES-67', 'Gráfico de progresso da sprint', 1, 2, 0, 24, 100, 1, NOW() - INTERVAL 4 DAY, NOW(), 1),
(248, 'Integração com Google Calendar', 'TES-68', 'Sincronizar datas de entrega com calendário', 1, 2, 0, 25, 100, 1, NOW() - INTERVAL 4 DAY, NOW(), 1),
(249, 'Corrigir upload de imagem em comentário', 'TES-69', 'Imagem não aparece após upload em alguns browsers', 2, 3, 0, 26, 100, 2, NOW() - INTERVAL 5 DAY, NOW(), 1),
(250, 'Adicionar campo de dependência entre tarefas', 'TES-70', 'Marcar que tarefa X depende de tarefa Y', 1, 2, 0, 27, 100, 1, NOW() - INTERVAL 5 DAY, NOW(), 1),
(251, 'Corrigir erro 403 ao aceitar convite', 'TES-71', 'Link de convite expira antes do prazo', 2, 4, 0, 28, 100, 2, NOW() - INTERVAL 6 DAY, NOW(), 1),
(252, 'Suporte a checklist dentro de tarefa', 'TES-72', 'Lista de verificação com checkbox', 3, 2, 0, 29, 100, 1, NOW() - INTERVAL 6 DAY, NOW(), 1),
(253, 'Melhorar contraste de cores no modo claro', 'TES-73', 'Alguns textos com contraste insuficiente', 4, 1, 0, 0, 100, 1, NOW() - INTERVAL 7 DAY, NOW(), 1),
(254, 'Adicionar barra de progresso por coluna', 'TES-74', 'Percentual de tarefas concluídas por status', 1, 1, 0, 30, 100, 1, NOW() - INTERVAL 7 DAY, NOW(), 1),
(255, 'Corrigir cálculo de dias úteis', 'TES-75', 'Data de entrega não desconta fins de semana', 2, 2, 0, 31, 100, 2, NOW() - INTERVAL 8 DAY, NOW(), 1),
(256, 'Adicionar preview de link em comentários', 'TES-76', 'Exibir thumbnail ao colar URL', 1, 1, 0, 32, 100, 1, NOW() - INTERVAL 8 DAY, NOW(), 1),
(257, 'Corrigir erro ao deletar sprint com tarefas', 'TES-77', 'Deletar sprint não move tarefas para backlog', 2, 3, 0, 33, 100, 2, NOW() - INTERVAL 9 DAY, NOW(), 1),
(258, 'Adicionar modo de foco por usuário', 'TES-78', 'Ocultar tarefas de outros usuários', 1, 1, 0, 34, 100, 1, NOW() - INTERVAL 9 DAY, NOW(), 1),
(259, 'Melhorar performance do kanban com 500+ cards', 'TES-79', 'Virtualização de lista para grandes volumes', 3, 4, 0, 35, 100, 1, NOW() - INTERVAL 10 DAY, NOW(), 1);

-- ============================================================
-- Projeto 101 (App Mobile — AM): 70 tarefas, AM-10 a AM-79
-- ============================================================
INSERT INTO Tarefas (Id, Titulo, Chave, Descricao, Status, Prioridade, Tipo, Ordem, ProjetoId, CriadorId, DataCriacao, DataAtualizacao, Ativo) VALUES
(260, 'Corrigir crash ao rotacionar tela', 'AM-10', 'App fecha ao girar de retrato para paisagem', 2, 4, 0, 0, 101, 2, NOW() - INTERVAL 25 DAY, NOW() - INTERVAL 1 DAY, 1),
(261, 'Implementar biometria no login', 'AM-11', 'Touch ID e Face ID para autenticação rápida', 3, 3, 0, 1, 101, 2, NOW() - INTERVAL 24 DAY, NOW() - INTERVAL 1 DAY, 1),
(262, 'Adicionar widget para iOS', 'AM-12', 'Widget de tarefas do dia para tela inicial', 1, 2, 0, 2, 101, 2, NOW() - INTERVAL 23 DAY, NOW() - INTERVAL 1 DAY, 1),
(263, 'Corrigir sincronização offline', 'AM-13', 'Conflitos ao reconectar após uso offline', 2, 4, 0, 3, 101, 1, NOW() - INTERVAL 22 DAY, NOW() - INTERVAL 1 DAY, 1),
(264, 'Reduzir tamanho do bundle Android', 'AM-14', 'APK acima de 80MB, reduzir para <50MB', 3, 3, 0, 4, 101, 2, NOW() - INTERVAL 21 DAY, NOW() - INTERVAL 1 DAY, 1),
(265, 'Implementar deep linking', 'AM-15', 'Links diretos para tarefa específica', 1, 2, 0, 5, 101, 2, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 1 DAY, 1),
(266, 'Corrigir teclado que cobre campos de texto', 'AM-16', 'Teclado virtual sobrepõe formulários em Android', 2, 3, 0, 6, 101, 1, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 1 DAY, 1),
(267, 'Adicionar animações de transição', 'AM-17', 'Transições suaves entre telas', 4, 1, 0, 0, 101, 2, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 1 DAY, 1),
(268, 'Integração com Apple Health', 'AM-18', 'Dados de bem-estar vinculados a produtividade', 1, 1, 0, 7, 101, 2, NOW() - INTERVAL 17 DAY, NOW() - INTERVAL 1 DAY, 1),
(269, 'Corrigir notificação silenciosa no Android 13', 'AM-19', 'Notificações não chegam com app fechado', 2, 4, 0, 8, 101, 1, NOW() - INTERVAL 16 DAY, NOW() - INTERVAL 1 DAY, 1),
(270, 'Suporte a tablets e iPads', 'AM-20', 'Layout adaptado para telas >= 768px', 1, 2, 0, 9, 101, 2, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 1 DAY, 1),
(271, 'Adicionar gesto de swipe para concluir tarefa', 'AM-21', 'Deslize para a direita = concluir', 3, 2, 0, 10, 101, 2, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 1 DAY, 1),
(272, 'Corrigir memória vazar no Android', 'AM-22', 'Uso de RAM cresce indefinidamente', 2, 4, 0, 11, 101, 1, NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 1 DAY, 1),
(273, 'Adicionar modo picture-in-picture', 'AM-23', 'Continuar reunião em PiP enquanto navega', 1, 1, 0, 12, 101, 2, NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 1 DAY, 1),
(274, 'Melhorar carregamento de avatares', 'AM-24', 'Fotos de usuário demoram para carregar', 3, 2, 0, 13, 101, 2, NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 1 DAY, 1),
(275, 'Corrigir crash no Android 14', 'AM-25', 'App fecha ao acessar câmera no Android 14', 2, 4, 0, 14, 101, 1, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, 1),
(276, 'Implementar compartilhamento de tarefa', 'AM-26', 'Compartilhar link de tarefa via WhatsApp/email', 3, 2, 0, 15, 101, 2, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 1 DAY, 1),
(277, 'Adicionar scanner de QR code', 'AM-27', 'Abrir tarefa via QR code impresso', 1, 1, 0, 16, 101, 2, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 1 DAY, 1),
(278, 'Corrigir data de entrega no timezone local', 'AM-28', 'Datas aparecem erradas em UTC-3', 2, 3, 0, 17, 101, 1, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 1 DAY, 1),
(279, 'Suporte a múltiplas contas no mesmo app', 'AM-29', 'Trocar entre contas sem fazer logout', 1, 2, 0, 18, 101, 2, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 1 DAY, 1),
(280, 'Melhorar UX do onboarding', 'AM-30', 'Reduzir de 7 para 4 telas no onboarding', 4, 2, 0, 1, 101, 2, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 1 DAY, 1),
(281, 'Adicionar modo de leitura rápida', 'AM-31', 'Resumo compacto de tarefas sem abrir detalhes', 1, 1, 0, 19, 101, 2, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 1 DAY, 1),
(282, 'Corrigir permissão de câmera no iOS 17', 'AM-32', 'Solicitação de permissão aparece em loop', 2, 4, 0, 20, 101, 1, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 1 DAY, 1),
(283, 'Adicionar suporte a Siri', 'AM-33', 'Criar tarefas por voz via Siri Shortcuts', 1, 2, 0, 21, 101, 2, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 1 DAY, 1),
(284, 'Corrigir refresh token expirado', 'AM-34', 'Usuário é deslogado antes do prazo esperado', 2, 3, 0, 22, 101, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(285, 'Adicionar tema personalizado por usuário', 'AM-35', 'Cores e fontes personalizáveis', 1, 1, 0, 23, 101, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(286, 'Implementar Stories de projeto', 'AM-36', 'Atualizações efêmeras do projeto estilo Stories', 1, 1, 0, 24, 101, 2, NOW() - INTERVAL 2 DAY, NOW(), 1),
(287, 'Corrigir busca que retorna resultado antigo', 'AM-37', 'Cache de busca não invalida corretamente', 2, 3, 0, 25, 101, 1, NOW() - INTERVAL 2 DAY, NOW(), 1),
(288, 'Adicionar reações em comentários do app', 'AM-38', 'Emojis de reação igual ao web', 3, 1, 0, 26, 101, 2, NOW() - INTERVAL 3 DAY, NOW(), 1),
(289, 'Corrigir paginação infinita na lista de tarefas', 'AM-39', 'Duplica registros ao chegar ao fim da lista', 2, 3, 0, 27, 101, 1, NOW() - INTERVAL 3 DAY, NOW(), 1),
(290, 'Implementar drag-drop nativo no mobile', 'AM-40', 'Reordenar tarefas arrastando com o dedo', 1, 2, 0, 28, 101, 2, NOW() - INTERVAL 4 DAY, NOW(), 1),
(291, 'Corrigir slow query na tela de projeto', 'AM-41', 'Tela de projeto leva 8s para carregar', 2, 4, 0, 29, 101, 1, NOW() - INTERVAL 4 DAY, NOW(), 1),
(292, 'Adicionar relatório no app', 'AM-42', 'Resumo de produtividade semanal', 1, 2, 0, 30, 101, 2, NOW() - INTERVAL 5 DAY, NOW(), 1),
(293, 'Corrigir ordenação de sprints', 'AM-43', 'Sprints aparecem fora de ordem cronológica', 2, 2, 0, 31, 101, 1, NOW() - INTERVAL 5 DAY, NOW(), 1),
(294, 'Adicionar tela de estatísticas pessoais', 'AM-44', 'Horas, tarefas concluídas, sequência de dias', 1, 2, 0, 32, 101, 2, NOW() - INTERVAL 6 DAY, NOW(), 1),
(295, 'Suporte a Apple Watch', 'AM-45', 'Complicação e app standalone para Apple Watch', 1, 1, 0, 33, 101, 2, NOW() - INTERVAL 6 DAY, NOW(), 1),
(296, 'Corrigir erro ao abrir notificação com app fechado', 'AM-46', 'Notificação não abre a tarefa correta', 2, 3, 0, 34, 101, 1, NOW() - INTERVAL 7 DAY, NOW(), 1),
(297, 'Implementar sync via iCloud', 'AM-47', 'Backup e sincronização de configurações via iCloud', 1, 1, 0, 35, 101, 2, NOW() - INTERVAL 7 DAY, NOW(), 1),
(298, 'Corrigir menu de contexto em Android', 'AM-48', 'Long press não abre o menu correto', 2, 2, 0, 36, 101, 1, NOW() - INTERVAL 8 DAY, NOW(), 1),
(299, 'Adicionar preview de arquivo antes de upload', 'AM-49', 'Exibir thumbnail antes de confirmar upload', 3, 1, 0, 37, 101, 2, NOW() - INTERVAL 8 DAY, NOW(), 1),
(300, 'Atualizar layout de cartão de tarefa', 'AM-50', 'Redesign do card com mais informação visual', 4, 2, 0, 2, 101, 2, NOW() - INTERVAL 9 DAY, NOW(), 1),
(301, 'Corrigir crash ao abrir arquivo PDF', 'AM-51', 'Leitor de PDF fecha o app no iPhone 14', 2, 4, 0, 38, 101, 1, NOW() - INTERVAL 9 DAY, NOW(), 1),
(302, 'Integração com Jira Mobile', 'AM-52', 'Importar tarefas do Jira', 1, 2, 0, 39, 101, 2, NOW() - INTERVAL 10 DAY, NOW(), 1),
(303, 'Corrigir contagem badge de notificações', 'AM-53', 'Badge mostra número errado no ícone do app', 2, 3, 0, 40, 101, 1, NOW() - INTERVAL 10 DAY, NOW(), 1),
(304, 'Adicionar suporte a ARKit para visualizações', 'AM-54', 'Gráficos de produtividade em AR', 1, 1, 0, 41, 101, 2, NOW() - INTERVAL 11 DAY, NOW(), 1),
(305, 'Corrigir regressão na versão 2.3.1', 'AM-55', 'Login lento após atualização da semana passada', 2, 4, 0, 42, 101, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(306, 'Implementar compartilhamento de tela na chamada', 'AM-56', 'Screen share durante videochamada no app', 1, 3, 0, 43, 101, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(307, 'Corrigir logout automático em background', 'AM-57', 'App faz logout quando fica em background por 10min', 2, 3, 0, 44, 101, 1, NOW() - INTERVAL 2 DAY, NOW(), 1),
(308, 'Adicionar gradiente no banner do perfil', 'AM-58', 'Visual mais moderno no perfil do usuário', 3, 1, 0, 45, 101, 2, NOW() - INTERVAL 2 DAY, NOW(), 1),
(309, 'Corrigir audio travado em chamadas VoIP', 'AM-59', 'Áudio para de funcionar após 2min de chamada', 2, 4, 0, 46, 101, 1, NOW() - INTERVAL 3 DAY, NOW(), 1),
(310, 'Publicar na App Store Connect', 'AM-60', 'Versão 2.4.0 pronta para submissão', 5, 3, 0, 0, 101, 2, NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 10 DAY, 1),
(311, 'Certificado de distribuição atualizado', 'AM-61', 'Renovar certificado Apple expirando em 30 dias', 5, 4, 0, 1, 101, 1, NOW() - INTERVAL 25 DAY, NOW() - INTERVAL 5 DAY, 1),
(312, 'Testes de regressão v2.3', 'AM-62', 'Suite completa de testes automatizados', 5, 3, 0, 2, 101, 2, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 5 DAY, 1),
(313, 'Corrigir warnings do Xcode 15', 'AM-63', 'Compilação com 47 warnings de deprecation', 5, 2, 0, 3, 101, 1, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 3 DAY, 1),
(314, 'Adicionar rastreamento de erros Crashlytics', 'AM-64', 'Firebase Crashlytics integrado', 5, 3, 0, 4, 101, 2, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, 1),
(315, 'Suporte a notch e Dynamic Island', 'AM-65', 'Layout adaptado para iPhone 14 e 15 Pro', 5, 2, 0, 5, 101, 2, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 1 DAY, 1),
(316, 'Configurar TestFlight para beta testers', 'AM-66', 'Distribuição beta para 50 usuários', 5, 2, 0, 6, 101, 1, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 1 DAY, 1),
(317, 'Revisar política de privacidade do app', 'AM-67', 'LGPD e App Store guidelines', 5, 2, 0, 7, 101, 2, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 1 DAY, 1),
(318, 'Implementar in-app purchase', 'AM-68', 'Plano Pro via StoreKit 2', 4, 3, 0, 3, 101, 2, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 1 DAY, 1),
(319, 'Adicionar animação de splash screen', 'AM-69', 'Lottie animation no splash', 3, 1, 0, 47, 101, 2, NOW() - INTERVAL 2 DAY, NOW(), 1),
(320, 'Corrigir gap visual no bottom nav bar', 'AM-70', 'Borda visível no Android em alguns devices', 2, 2, 0, 48, 101, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(321, 'Adicionar onboarding interativo', 'AM-71', 'Tour guiado na primeira abertura', 1, 2, 0, 49, 101, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(322, 'Corrigir pull-to-refresh que não para', 'AM-72', 'Indicador de refresh gira indefinidamente', 2, 3, 0, 50, 101, 1, NOW() - INTERVAL 1 DAY, NOW(), 1),
(323, 'Implementar chat em tempo real no app', 'AM-73', 'WebSocket para mensagens instantâneas', 1, 3, 0, 51, 101, 2, NOW() - INTERVAL 2 DAY, NOW(), 1),
(324, 'Corrigir freeze ao abrir galeria', 'AM-74', 'App trava 3-5s ao acessar galeria de fotos', 2, 4, 0, 52, 101, 1, NOW() - INTERVAL 2 DAY, NOW(), 1),
(325, 'Adicionar feedback háptico', 'AM-75', 'Vibração ao completar ações importantes', 3, 1, 0, 53, 101, 2, NOW() - INTERVAL 3 DAY, NOW(), 1),
(326, 'Corrigir sessão expirada sem aviso', 'AM-76', 'Usuário perde trabalho quando sessão expira', 2, 4, 0, 54, 101, 1, NOW() - INTERVAL 3 DAY, NOW(), 1),
(327, 'Adicionar suporte a USB-C para transferência', 'AM-77', 'Importar/exportar dados via cabo', 1, 1, 0, 55, 101, 2, NOW() - INTERVAL 4 DAY, NOW(), 1),
(328, 'Corrigir ícone errado no Android 12', 'AM-78', 'Ícone adaptativo não aplica tema monocromático', 2, 2, 0, 56, 101, 1, NOW() - INTERVAL 4 DAY, NOW(), 1),
(329, 'Adicionar widget Android para Meu Dia', 'AM-79', 'Widget 4x2 com tarefas do dia no homescreen Android', 1, 2, 0, 57, 101, 2, NOW() - INTERVAL 5 DAY, NOW(), 1);

-- ============================================================
-- Projeto 102 (Site Institucional — SI): 50 tarefas, SI-10 a SI-59
-- ============================================================
INSERT INTO Tarefas (Id, Titulo, Chave, Descricao, Status, Prioridade, Tipo, Ordem, ProjetoId, CriadorId, DataCriacao, DataAtualizacao, Ativo) VALUES
(330, 'Redesign da home page', 'SI-10', 'Nova identidade visual para a página inicial', 3, 3, 0, 0, 102, 2, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 1 DAY, 1),
(331, 'Corrigir links quebrados', 'SI-11', 'Auditoria e correção de 404s internos', 2, 3, 0, 1, 102, 2, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 1 DAY, 1),
(332, 'Implementar chat de suporte', 'SI-12', 'Intercom ou Crisp para suporte online', 1, 2, 0, 2, 102, 3, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 1 DAY, 1),
(333, 'Corrigir Core Web Vitals', 'SI-13', 'LCP acima de 4s no mobile, precisa estar abaixo de 2.5s', 2, 4, 0, 3, 102, 2, NOW() - INTERVAL 17 DAY, NOW() - INTERVAL 1 DAY, 1),
(334, 'Adicionar certificado SSL wildcard', 'SI-14', 'Cobrir todos os subdomínios com um único certificado', 5, 4, 0, 0, 102, 2, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 30 DAY, 1),
(335, 'Migrar de HTTP para HTTPS', 'SI-15', 'Redirecionamento 301 e HSTS', 5, 4, 0, 1, 102, 2, NOW() - INTERVAL 55 DAY, NOW() - INTERVAL 25 DAY, 1),
(336, 'Criar página de preços', 'SI-16', 'Tabela comparativa de planos', 3, 2, 0, 4, 102, 3, NOW() - INTERVAL 16 DAY, NOW() - INTERVAL 1 DAY, 1),
(337, 'Corrigir menu mobile com 5+ itens', 'SI-17', 'Hambúrguer não fecha ao clicar em subitem', 2, 3, 0, 5, 102, 2, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 1 DAY, 1),
(338, 'Adicionar vídeo explicativo na home', 'SI-18', 'Hero section com vídeo autoplay mudo', 1, 2, 0, 6, 102, 3, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 1 DAY, 1),
(339, 'Configurar CDN para assets', 'SI-19', 'Cloudflare para imagens e CSS/JS', 5, 3, 0, 2, 102, 2, NOW() - INTERVAL 50 DAY, NOW() - INTERVAL 20 DAY, 1),
(340, 'Criar página de casos de sucesso', 'SI-20', 'Depoimentos e logos de clientes', 1, 2, 0, 7, 102, 3, NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 1 DAY, 1),
(341, 'Corrigir velocidade de carregamento de fontes', 'SI-21', 'Usar font-display: swap para evitar FOIT', 2, 2, 0, 8, 102, 2, NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 1 DAY, 1),
(342, 'Implementar newsletter', 'SI-22', 'Formulário de captura integrado ao Mailchimp', 3, 2, 0, 9, 102, 3, NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 1 DAY, 1),
(343, 'Adicionar mapa de localização', 'SI-23', 'Google Maps embed na página de contato', 4, 1, 0, 3, 102, 3, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, 1),
(344, 'Corrigir CLS no header', 'SI-24', 'Cumulative Layout Shift > 0.1 no header ao carregar logo', 2, 3, 0, 10, 102, 2, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 1 DAY, 1),
(345, 'Adicionar seção de parceiros', 'SI-25', 'Logos dos parceiros com link', 1, 1, 0, 11, 102, 3, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 1 DAY, 1),
(346, 'Configurar Google Search Console', 'SI-26', 'Verificação e monitoramento de indexação', 5, 2, 0, 4, 102, 2, NOW() - INTERVAL 45 DAY, NOW() - INTERVAL 10 DAY, 1),
(347, 'Adicionar FAQ com schema markup', 'SI-27', 'Perguntas frequentes com rich snippets', 3, 2, 0, 12, 102, 3, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 1 DAY, 1),
(348, 'Corrigir imagem de OG Tag', 'SI-28', 'Imagem de compartilhamento incorreta no WhatsApp', 2, 2, 0, 13, 102, 2, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 1 DAY, 1),
(349, 'Implementar teste A/B no CTA', 'SI-29', 'Testar diferentes textos no botão principal', 1, 2, 0, 14, 102, 3, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 1 DAY, 1),
(350, 'Adicionar página de status do sistema', 'SI-30', 'Statuspage integrado ao monitoramento', 4, 2, 0, 5, 102, 2, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 1 DAY, 1),
(351, 'Corrigir erro 500 no formulário de contato', 'SI-31', 'Envio de email falha em produção', 2, 4, 0, 15, 102, 2, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 1 DAY, 1),
(352, 'Adicionar player de podcast', 'SI-32', 'Episódios do podcast do produto no site', 1, 1, 0, 16, 102, 3, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 1 DAY, 1),
(353, 'Corrigir data incorreta no blog', 'SI-33', 'Posts mostram data de hoje em vez da publicação', 2, 2, 0, 17, 102, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(354, 'Adicionar tabela de comparação com concorrentes', 'SI-34', 'Comparativo lado a lado', 1, 2, 0, 18, 102, 3, NOW() - INTERVAL 1 DAY, NOW(), 1),
(355, 'Corrigir footer cortado no Safari', 'SI-35', 'Footer não aparece completamente no iOS Safari', 2, 2, 0, 19, 102, 2, NOW() - INTERVAL 1 DAY, NOW(), 1),
(356, 'Adicionar animações scroll-triggered', 'SI-36', 'Elementos entram na tela com animação suave', 3, 1, 0, 20, 102, 3, NOW() - INTERVAL 2 DAY, NOW(), 1),
(357, 'Configurar redirects legados', 'SI-37', 'URLs antigas do site v1 redirecionando para v2', 5, 3, 0, 6, 102, 2, NOW() - INTERVAL 40 DAY, NOW() - INTERVAL 8 DAY, 1),
(358, 'Criar página de demo ao vivo', 'SI-38', 'Iframe ou sandbox interativo do produto', 1, 3, 0, 21, 102, 3, NOW() - INTERVAL 2 DAY, NOW(), 1),
(359, 'Corrigir print do site', 'SI-39', 'Versão impressa tem elementos cortados', 1, 1, 0, 22, 102, 3, NOW() - INTERVAL 3 DAY, NOW(), 1),
(360, 'Adicionar modo de alto contraste', 'SI-40', 'Acessibilidade para deficiência visual', 1, 2, 0, 23, 102, 3, NOW() - INTERVAL 3 DAY, NOW(), 1),
(361, 'Corrigir indexação de posts do blog', 'SI-41', 'Google não indexando posts mais antigos', 2, 3, 0, 24, 102, 2, NOW() - INTERVAL 4 DAY, NOW(), 1),
(362, 'Implementar busca no blog', 'SI-42', 'Algolia para busca full-text nos posts', 1, 2, 0, 25, 102, 3, NOW() - INTERVAL 4 DAY, NOW(), 1),
(363, 'Adicionar breadcrumbs', 'SI-43', 'Navegação hierárquica com schema markup', 3, 1, 0, 26, 102, 3, NOW() - INTERVAL 5 DAY, NOW(), 1),
(364, 'Corrigir hydration error no Next.js', 'SI-44', 'Mismatch entre SSR e CSR em alguns componentes', 2, 3, 0, 27, 102, 2, NOW() - INTERVAL 5 DAY, NOW(), 1),
(365, 'Adicionar tooltips nos planos', 'SI-45', 'Explicar funcionalidades com hover', 4, 1, 0, 7, 102, 3, NOW() - INTERVAL 6 DAY, NOW(), 1),
(366, 'Configurar canonical URLs', 'SI-46', 'Evitar conteúdo duplicado para SEO', 5, 2, 0, 8, 102, 2, NOW() - INTERVAL 35 DAY, NOW() - INTERVAL 5 DAY, 1),
(367, 'Adicionar contador de clientes ao vivo', 'SI-47', 'Número de empresas usando o produto', 3, 1, 0, 28, 102, 3, NOW() - INTERVAL 6 DAY, NOW(), 1),
(368, 'Corrigir título duplicado em /precos e /planos', 'SI-48', 'Duas páginas com mesmo title tag', 2, 2, 0, 29, 102, 2, NOW() - INTERVAL 7 DAY, NOW(), 1),
(369, 'Criar página de documentação pública', 'SI-49', 'Docs como parte do site institucional', 1, 3, 0, 30, 102, 3, NOW() - INTERVAL 7 DAY, NOW(), 1),
(370, 'Configurar lazy loading de imagens', 'SI-50', 'loading="lazy" em todas as imagens abaixo do fold', 5, 2, 0, 9, 102, 2, NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 3 DAY, 1),
(371, 'Adicionar seção de integraçoes', 'SI-51', 'Logos e links de ferramentas integradas', 1, 2, 0, 31, 102, 3, NOW() - INTERVAL 8 DAY, NOW(), 1),
(372, 'Corrigir flash branco no carregamento', 'SI-52', 'Fundo branco pisca antes de carregar o tema', 2, 2, 0, 32, 102, 2, NOW() - INTERVAL 8 DAY, NOW(), 1),
(373, 'Adicionar modo de leitura no blog', 'SI-53', 'Modo de leitura focado sem distrações', 1, 1, 0, 33, 102, 3, NOW() - INTERVAL 9 DAY, NOW(), 1),
(374, 'Corrigir contagem de leitura estimada', 'SI-54', 'Tempo de leitura calculado errado em posts com código', 2, 1, 0, 34, 102, 2, NOW() - INTERVAL 9 DAY, NOW(), 1),
(375, 'Implementar comentários no blog via Disqus', 'SI-55', 'Sistema de comentários terceirizado', 1, 1, 0, 35, 102, 3, NOW() - INTERVAL 10 DAY, NOW(), 1),
(376, 'Adicionar seção de changelog', 'SI-56', 'Histórico público de atualizações do produto', 3, 2, 0, 36, 102, 3, NOW() - INTERVAL 10 DAY, NOW(), 1),
(377, 'Corrigir URL com caracteres especiais', 'SI-57', 'Acentos em URLs causam 404 em alguns servidores', 2, 3, 0, 37, 102, 2, NOW() - INTERVAL 11 DAY, NOW(), 1),
(378, 'Adicionar botão de volta ao topo', 'SI-58', 'Botão flutuante em páginas longas', 4, 1, 0, 10, 102, 3, NOW() - INTERVAL 11 DAY, NOW(), 1),
(379, 'Implementar infinite scroll no blog', 'SI-59', 'Carregar mais posts ao rolar sem paginação', 1, 2, 0, 38, 102, 3, NOW() - INTERVAL 12 DAY, NOW(), 1);

-- ============================================================
-- Responsáveis: vincular usuário 1 e variados a todas as tarefas
-- ============================================================
INSERT IGNORE INTO TarefaResponsaveis (TarefaId, UsuarioId, DataCriacao, Ativo) VALUES
-- Projeto 100: usuário 1 responsável por todas, alguns com usuário 2 ou 3
(200,1,NOW(),1),(201,1,NOW(),1),(202,1,NOW(),1),(203,1,NOW(),1),(204,1,NOW(),1),
(205,1,NOW(),1),(206,1,NOW(),1),(207,1,NOW(),1),(208,1,NOW(),1),(209,1,NOW(),1),
(210,1,NOW(),1),(211,1,NOW(),1),(212,1,NOW(),1),(213,1,NOW(),1),(214,1,NOW(),1),
(215,1,NOW(),1),(216,1,NOW(),1),(217,1,NOW(),1),(218,1,NOW(),1),(219,1,NOW(),1),
(220,1,NOW(),1),(221,1,NOW(),1),(222,1,NOW(),1),(223,1,NOW(),1),(224,1,NOW(),1),
(225,1,NOW(),1),(226,1,NOW(),1),(227,1,NOW(),1),(228,1,NOW(),1),(229,1,NOW(),1),
(230,1,NOW(),1),(231,1,NOW(),1),(232,1,NOW(),1),(233,1,NOW(),1),(234,1,NOW(),1),
(235,1,NOW(),1),(236,1,NOW(),1),(237,1,NOW(),1),(238,1,NOW(),1),(239,1,NOW(),1),
(240,1,NOW(),1),(241,1,NOW(),1),(242,1,NOW(),1),(243,1,NOW(),1),(244,1,NOW(),1),
(245,1,NOW(),1),(246,1,NOW(),1),(247,1,NOW(),1),(248,1,NOW(),1),(249,1,NOW(),1),
(250,1,NOW(),1),(251,1,NOW(),1),(252,1,NOW(),1),(253,1,NOW(),1),(254,1,NOW(),1),
(255,1,NOW(),1),(256,1,NOW(),1),(257,1,NOW(),1),(258,1,NOW(),1),(259,1,NOW(),1),
-- Co-responsáveis em alguns
(203,2,NOW(),1),(206,2,NOW(),1),(210,2,NOW(),1),(218,2,NOW(),1),(228,2,NOW(),1),
(232,2,NOW(),1),(235,2,NOW(),1),(239,2,NOW(),1),(242,2,NOW(),1),(246,2,NOW(),1),
(207,3,NOW(),1),(209,3,NOW(),1),(213,3,NOW(),1),(216,3,NOW(),1),(230,3,NOW(),1),
-- Projeto 101: usuário 1 em todos, alternando com 2 e 3
(260,1,NOW(),1),(261,1,NOW(),1),(262,1,NOW(),1),(263,1,NOW(),1),(264,1,NOW(),1),
(265,1,NOW(),1),(266,1,NOW(),1),(267,1,NOW(),1),(268,1,NOW(),1),(269,1,NOW(),1),
(270,1,NOW(),1),(271,1,NOW(),1),(272,1,NOW(),1),(273,1,NOW(),1),(274,1,NOW(),1),
(275,1,NOW(),1),(276,1,NOW(),1),(277,1,NOW(),1),(278,1,NOW(),1),(279,1,NOW(),1),
(280,1,NOW(),1),(281,1,NOW(),1),(282,1,NOW(),1),(283,1,NOW(),1),(284,1,NOW(),1),
(285,1,NOW(),1),(286,1,NOW(),1),(287,1,NOW(),1),(288,1,NOW(),1),(289,1,NOW(),1),
(290,1,NOW(),1),(291,1,NOW(),1),(292,1,NOW(),1),(293,1,NOW(),1),(294,1,NOW(),1),
(295,1,NOW(),1),(296,1,NOW(),1),(297,1,NOW(),1),(298,1,NOW(),1),(299,1,NOW(),1),
(300,1,NOW(),1),(301,1,NOW(),1),(302,1,NOW(),1),(303,1,NOW(),1),(304,1,NOW(),1),
(305,1,NOW(),1),(306,1,NOW(),1),(307,1,NOW(),1),(308,1,NOW(),1),(309,1,NOW(),1),
(310,1,NOW(),1),(311,1,NOW(),1),(312,1,NOW(),1),(313,1,NOW(),1),(314,1,NOW(),1),
(315,1,NOW(),1),(316,1,NOW(),1),(317,1,NOW(),1),(318,1,NOW(),1),(319,1,NOW(),1),
(320,1,NOW(),1),(321,1,NOW(),1),(322,1,NOW(),1),(323,1,NOW(),1),(324,1,NOW(),1),
(325,1,NOW(),1),(326,1,NOW(),1),(327,1,NOW(),1),(328,1,NOW(),1),(329,1,NOW(),1),
-- Co-responsáveis AM
(261,2,NOW(),1),(264,2,NOW(),1),(271,2,NOW(),1),(276,2,NOW(),1),(280,2,NOW(),1),
(263,3,NOW(),1),(266,3,NOW(),1),(269,3,NOW(),1),(272,3,NOW(),1),(275,3,NOW(),1),
-- Projeto 102: usuário 1 em todos
(330,1,NOW(),1),(331,1,NOW(),1),(332,1,NOW(),1),(333,1,NOW(),1),(334,1,NOW(),1),
(335,1,NOW(),1),(336,1,NOW(),1),(337,1,NOW(),1),(338,1,NOW(),1),(339,1,NOW(),1),
(340,1,NOW(),1),(341,1,NOW(),1),(342,1,NOW(),1),(343,1,NOW(),1),(344,1,NOW(),1),
(345,1,NOW(),1),(346,1,NOW(),1),(347,1,NOW(),1),(348,1,NOW(),1),(349,1,NOW(),1),
(350,1,NOW(),1),(351,1,NOW(),1),(352,1,NOW(),1),(353,1,NOW(),1),(354,1,NOW(),1),
(355,1,NOW(),1),(356,1,NOW(),1),(357,1,NOW(),1),(358,1,NOW(),1),(359,1,NOW(),1),
(360,1,NOW(),1),(361,1,NOW(),1),(362,1,NOW(),1),(363,1,NOW(),1),(364,1,NOW(),1),
(365,1,NOW(),1),(366,1,NOW(),1),(367,1,NOW(),1),(368,1,NOW(),1),(369,1,NOW(),1),
(370,1,NOW(),1),(371,1,NOW(),1),(372,1,NOW(),1),(373,1,NOW(),1),(374,1,NOW(),1),
(375,1,NOW(),1),(376,1,NOW(),1),(377,1,NOW(),1),(378,1,NOW(),1),(379,1,NOW(),1),
-- Co-responsáveis SI
(330,2,NOW(),1),(333,2,NOW(),1),(337,2,NOW(),1),(341,2,NOW(),1),(344,2,NOW(),1),
(331,3,NOW(),1),(336,3,NOW(),1),(342,3,NOW(),1),(347,3,NOW(),1),(351,3,NOW(),1);

-- ============================================================
-- Verificação final
-- ============================================================
SELECT
    p.Nome AS Projeto,
    COUNT(t.Id) AS TotalTarefas,
    SUM(CASE WHEN t.Status IN (1,2,3,4) THEN 1 ELSE 0 END) AS Ativas,
    SUM(CASE WHEN t.Status = 5 THEN 1 ELSE 0 END) AS Concluidas
FROM Tarefas t
JOIN Projetos p ON p.Id = t.ProjetoId
WHERE t.Ativo = 1 AND t.Id >= 200
GROUP BY p.Id, p.Nome
ORDER BY p.Id;
