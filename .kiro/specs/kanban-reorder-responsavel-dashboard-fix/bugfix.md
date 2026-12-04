# Bugfix Requirements Document

## Introduction

This document covers three bugs in TesisFlow (ASP.NET Core 9 + Angular):

1. **Kanban cross-column reorder returns HTTP 500** — dragging a card to an empty column or to index 0 silently drops the moved task from the reorder payload because `coletarOrdens()` skips tasks whose `ordem` already equals their array index. The backend receives an incomplete list, cannot update the task's `Status`, and responds with a 500 error.

2. **"Criar +" button does not pre-select the logged-in user as assignee** — in `GlobalTaskDialogComponent`, `form.patchValue({ responsavelIds: [criadorId] })` is called before the asynchronous `projetoService.obter()` call finishes populating `this.membros`. Because the `<mat-select>` has no matching `<mat-option>` at patch time, the selection is never rendered, leaving the field empty.

3. **Dashboard loads slowly with 200–300 tasks** — `ObterPorResponsavelAsync` returns all tasks regardless of status, including completed and cancelled ones, while loading heavy navigation properties (`Categoria`, `Criador`, `Sprint`) that the dashboard does not use. On the frontend, `carregar()` and `carregarComentariosRecentes()` are called sequentially, and `meuDiaService.inicializar()` may run redundantly.

---

## Bug Analysis

### Current Behavior (Defect)

**Bug 1 — Kanban cross-column reorder**

1.1 WHEN a card is dragged from one Kanban column to another column that is empty THEN the system omits the moved task from the reorder payload sent to `PUT /api/Tarefas/reordenar`

1.2 WHEN a card is dragged to a position whose array index equals the task's current `ordem` value THEN the system omits that task from the reorder payload

1.3 WHEN the reorder payload is missing the moved task THEN the system returns HTTP 500 from `PUT /api/Tarefas/reordenar` without updating the task's `Status` or `Ordem`

**Bug 2 — "Criar +" missing default assignee**

2.1 WHEN a user opens the global task creation dialog via the navbar "Criar +" button and selects a project THEN the system renders the "Responsáveis" field empty instead of pre-selecting the logged-in user

2.2 WHEN `onProjetoChange()` calls `form.patchValue({ responsavelIds: [criadorId] })` before `this.membros` is populated THEN the system does not display the pre-selected value because no matching `<mat-option>` exists at patch time

**Bug 3 — Dashboard performance**

3.1 WHEN a user opens the dashboard and has 200 or more tasks THEN the system fetches all tasks regardless of status (including `Feito` and `Cancelado`), causing unnecessary data transfer over the network

3.2 WHEN `ObterPorResponsavelAsync` builds the query THEN the system eagerly loads `Categoria`, `Criador`, and `Sprint` navigation properties that the dashboard view does not consume

3.3 WHEN the `DashboardComponent` initializes THEN the system calls `carregar()` and `carregarComentariosRecentes()` sequentially, so the second call does not start until the first completes

3.4 WHEN `meuDiaService.inicializar()` is called on each dashboard visit THEN the system re-runs initialization even when it has already been completed in the current session

---

### Expected Behavior (Correct)

**Bug 1 — Kanban cross-column reorder**

2.1 WHEN a card is dragged from one Kanban column to another THEN the system SHALL include the moved task in the reorder payload regardless of whether its `ordem` value equals its new array index

2.2 WHEN `coletarOrdens()` builds the payload for a column THEN the system SHALL add every task in the column to `itens`, updating `ordem` to the current array index unconditionally

2.3 WHEN the reorder payload contains the moved task with its updated `Status` and `Ordem` THEN the system SHALL return HTTP 200 and persist the new column assignment and order

**Bug 2 — "Criar +" missing default assignee**

2.4 WHEN a user selects a project in the global task creation dialog THEN the system SHALL pre-select the logged-in user in the "Responsáveis" field after `this.membros` has been populated

2.5 WHEN `projetoService.obter()` resolves and `this.membros` is populated THEN the system SHALL apply `form.patchValue({ responsavelIds: [criadorId] })` so the `<mat-select>` has a matching `<mat-option>` available at patch time

**Bug 3 — Dashboard performance**

2.6 WHEN `ObterPorResponsavelAsync` is called for the dashboard THEN the system SHALL filter tasks to only active statuses (excluding `Feito` and `Cancelado`) before returning results to the client

2.7 WHEN `ObterPorResponsavelAsync` projects the result set THEN the system SHALL return only the fields the dashboard requires: `Id`, `Titulo`, `Chave`, `Status`, `Prioridade`, `ProjetoId`, `ProjetoNome`, `DataEntrega`, and the assignees list (`Id`, `Nome`, `Foto`)

2.8 WHEN the `DashboardComponent` initializes THEN the system SHALL dispatch `carregar()` and `carregarComentariosRecentes()` in parallel using `forkJoin` or equivalent

2.9 WHEN `meuDiaService.inicializar()` has already run in the current session THEN the system SHALL skip redundant re-initialization on subsequent dashboard visits

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a card is reordered within the same Kanban column THEN the system SHALL CONTINUE TO update task order correctly without changing the task's `Status`

3.2 WHEN a card is dragged across columns and its `ordem` does not equal its new index THEN the system SHALL CONTINUE TO include it in the payload and persist the change as before

3.3 WHEN a task is created from a project's Kanban board directly (not via "Criar +") THEN the system SHALL CONTINUE TO assign responsible users as it currently does

3.4 WHEN a user opens the global task creation dialog and no project is selected THEN the system SHALL CONTINUE TO show an empty "Responsáveis" field without errors

3.5 WHEN the dashboard fetches tasks for a user with fewer than 50 active tasks THEN the system SHALL CONTINUE TO display all tasks correctly with the same field values

3.6 WHEN `ObterPorResponsavelAsync` is called by any context other than the dashboard that expects all statuses THEN the system SHALL CONTINUE TO return results correctly for that context (or a separate query path is used for the dashboard)

3.7 WHEN the user navigates away from the dashboard and returns THEN the system SHALL CONTINUE TO load dashboard data without errors

3.8 WHEN `meuDiaService.inicializar()` has not yet run in the current session THEN the system SHALL CONTINUE TO execute initialization on first dashboard visit
