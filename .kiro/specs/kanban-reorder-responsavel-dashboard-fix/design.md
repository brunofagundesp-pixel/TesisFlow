# Kanban Reorder / Responsável / Dashboard Bugfix Design

## Overview

This document covers three bugs in TesisFlow (ASP.NET Core 9 + Angular) that share a single fix deployment:

1. **Bug 1 — Kanban cross-column drag returns HTTP 500**: `coletarOrdens()` skips tasks whose `ordem` already equals their array index, so when a card is moved to an empty column or to index 0, the moved task is absent from the `PUT /api/Tarefas/reordenar` payload. The backend cannot update the task's `Status` and returns 500.

2. **Bug 2 — "Criar +" dialog shows no default assignee**: `GlobalTaskDialogComponent.onProjetoChange()` calls `form.patchValue({ responsavelIds: [criadorId] })` before the asynchronous `projetoService.obter()` call populates `this.membros`. The `<mat-select>` has no matching `<mat-option>` at patch time, so the selection is never rendered.

3. **Bug 3 — Dashboard slow with many tasks**: `ObterPorResponsavelAsync` loads every task (including `Feito` and `Cancelado`) with heavy navigation properties the dashboard does not need. The frontend also calls `carregar()` and `carregarComentariosRecentes()` sequentially and may re-run `meuDiaService.inicializar()` on every visit.

Each bug has an independent bug condition and fix. All three are shipped together because they touch the same user story (task management UX) and share the same test run.

---

## Glossary

- **Bug_Condition (C)**: A predicate over inputs/state that is `true` exactly when the defect manifests.
- **Property (P)**: The desired observable outcome when `C(X)` is true (the fix must satisfy this).
- **Preservation**: The set of behaviors that must be identical before and after the fix for all inputs where `C(X)` is false.
- **`coletarOrdens`**: Private method in `kanban.ts` (`src/TesisFlow.Web/ClientApp/src/app/features/tarefas/kanban.ts`) that iterates over a column's task array and pushes `TarefaMove` objects into the payload, but only when `t.ordem !== i`.
- **`soltar`**: Public method in `kanban.ts` that handles `CdkDragDrop` events (both same-column and cross-column moves).
- **`onProjetoChange`**: Method in `global-task-dialog.ts` (`src/TesisFlow.Web/ClientApp/src/app/shared/global-task-dialog.ts`) that resets and re-populates the form when the user picks a project.
- **`this.membros`**: Array on `GlobalTaskDialogComponent` that the `<mat-select>` for Responsáveis iterates over to build `<mat-option>` elements.
- **`ObterParaDashboardAsync`**: New repository method in `TarefaRepositorio.cs` that replaces the dashboard's use of `ObterPorResponsavelAsync`, filtering and projecting only what the dashboard needs.
- **`TarefaDashboardDTO`**: New lightweight DTO in `TarefaDTO.cs` containing only the fields the dashboard view consumes.
- **`forkJoin`**: RxJS operator used to dispatch parallel HTTP calls and wait for both to complete before updating the view.
- **`StatusTarefa`**: Enum with values Backlog, Fazer, Andamento, Revisao, Feito, Cancelado.

---

## Bug Details

### Bug 1 — Kanban cross-column drag returns HTTP 500

#### Bug Condition

The bug manifests when a card is dragged from one column to another and the moved card's `ordem` happens to equal its index in the destination array immediately after `transferArrayItem`. Because `coletarOrdens` only pushes items when `t.ordem !== i`, the moved card is silently dropped from the payload. The backend receives an `itens` list that does not contain the moved task, cannot persist its new `Status`, and throws a 500.

**Formal Specification:**
```
FUNCTION isBugCondition_1(event: CdkDragDrop<Tarefa[]>)
  INPUT: event of type CdkDragDrop<Tarefa[]>
  OUTPUT: boolean

  movedTask := event.container.data[event.currentIndex]  // after transferArrayItem
  RETURN event.previousContainer !== event.container
         AND movedTask.ordem = event.currentIndex
END FUNCTION
```

#### Examples

- **Empty destination column**: User drags a card to an empty column. After `transferArrayItem`, the card is at index 0 and `t.ordem` was already `0`. `coletarOrdens` skips it → 500.
- **Destination column has cards, card lands at index 0**: Card moved from column B to position 0 in column A. Its prior `ordem` was `0`. Condition triggers → 500.
- **Card lands at index matching its `ordem`**: Card at position 2 (`ordem = 2`) moved to column C and placed at index 2. Same condition → 500.
- **Card moved within the same column**: `previousContainer === container`, so `isBugCondition_1` is false → no bug.

---

### Bug 2 — "Criar +" dialog shows no default assignee

#### Bug Condition

The bug manifests when `onProjetoChange` is called and the `patchValue` runs before the subscribe callback returns and populates `this.membros`.

**Formal Specification:**
```
FUNCTION isBugCondition_2(state)
  INPUT: state representing the execution moment of patchValue
  OUTPUT: boolean

  RETURN patchValue_called_before_membros_populated(state)
         // i.e., this.membros.length = 0 at the time form.patchValue runs
END FUNCTION
```

#### Examples

- **User opens "Criar +" and selects any project**: `onProjetoChange` fires, `membros` is reset to `[]`, `patchValue` runs immediately, `<mat-option>` list is empty → no visual selection → bug.
- **User opens task creation from within a project board**: `data.projetoId` is already set, `membros` is populated synchronously from `data.projeto` before the form is built → no bug (patch happens after membros are available).
- **User switches project in the dialog dropdown**: Each switch calls `onProjetoChange` → bug recurs every time.

---

### Bug 3 — Dashboard loads slowly

#### Bug Condition

The bug manifests across three contributing factors that all apply when the dashboard initialises.

**Formal Specification:**
```
FUNCTION isBugCondition_3(context)
  INPUT: context representing DashboardComponent.ngOnInit state
  OUTPUT: boolean

  RETURN ObterPorResponsavelAsync_includes_finished_tasks(context)
         OR navigation_properties_eagerly_loaded(context)
         OR calls_are_sequential(context)
         OR meuDia_reinitializes_redundantly(context)
END FUNCTION
```

#### Examples

- **User with 250 tasks (200 Feito/Cancelado)**: The old query returns all 250; the new endpoint returns 50 → 5× payload reduction.
- **Dashboard cold load**: Both `carregar()` and `carregarComentariosRecentes()` fire sequentially; total latency = sum of both. With `forkJoin`, latency = max of both.
- **User navigates away and returns to dashboard**: `meuDiaService.inicializar()` runs again even though data is in memory.

---

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**

- Same-column reorder (`previousContainer === container`) MUST continue to call `coletarOrdens` and persist the new order correctly.
- Cross-column moves where the moved card's `ordem` does NOT equal its new index MUST continue to work as before.
- Opening the task creation dialog from within a project board (where `data.projetoId` is pre-set) MUST continue to pre-select the creator with no regression.
- When no project is selected in the dialog, the Responsáveis field MUST remain empty without errors.
- Dashboard for users with fewer than 50 active tasks MUST display the same task data with the same field values.
- `ObterPorResponsavelAsync` called from any context other than the dashboard (if one exists) MUST remain unaffected; the dashboard uses a new, separate `ObterParaDashboardAsync` path.
- All dashboard interactions unrelated to initial load (status changes, quick replies, Meu Dia toggles) MUST continue to work identically.
- When `meuDiaService` has not yet initialised in the current session, the dashboard MUST still trigger initialisation on first visit.

**Scope:**

All inputs and states where `isBugCondition_1`, `isBugCondition_2`, and `isBugCondition_3` all return `false` must behave identically to the original code.

---

## Hypothesized Root Cause

### Bug 1 Root Cause

1. **Incorrect guard in `coletarOrdens`**: The condition `if (t.ordem !== i)` was intended as an optimisation (skip tasks that did not move). It is correct for same-column reorders but wrong for cross-column moves, where the moved task must always be included regardless of index equality, because its `Status` has changed.

2. **Missing unconditional push for the moved task**: `soltar` updates `tarefa.status = novoStatus` but then delegates entirely to `coletarOrdens` to build the payload, trusting the guard to handle it. When the guard fires, the status update is lost.

### Bug 2 Root Cause

1. **Ordering error in `onProjetoChange`**: `form.patchValue` is called synchronously at the top of the method, before the `subscribe` callback that sets `this.membros` has had a chance to run. Angular's `<mat-select>` renders options from `this.membros` synchronously; if the array is empty when `patchValue` runs, no option matches the patched value and the visual selection is discarded.

### Bug 3 Root Cause

1. **Over-fetching in `ObterPorResponsavelAsync`**: The query does not filter by `Status`, so completed and cancelled tasks are always included. It also uses `Include` for `Categoria`, `Criador`, and `Sprint`, which the dashboard view does not render.

2. **Sequential HTTP calls in `ngOnInit`**: `carregar()` and `carregarComentariosRecentes()` are called one after the other in `ngOnInit`. The second call does not start until the first `subscribe` callback fires.

3. **Unconditional `meuDiaService.inicializar()` call**: There is no guard; the service re-fetches on every dashboard visit even when the data is already loaded from the same session.

---

## Correctness Properties

Property 1: Bug Condition — Cross-Column Move Always Includes Moved Task

_For any_ `CdkDragDrop` event where `previousContainer !== container`, the fixed `soltar` function SHALL include the moved task in the `TarefaMove[]` payload with its updated `status` equal to `novoStatus` and `ordem` equal to `event.currentIndex`, regardless of the task's prior `ordem` value.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation — Same-Column Reorder Unaffected

_For any_ `CdkDragDrop` event where `previousContainer === container`, the fixed `soltar` function SHALL produce a payload identical to the original `soltar` function, preserving same-column order persistence without altering task `Status`.

**Validates: Requirements 3.1, 3.2**

Property 3: Bug Condition — Default Assignee Visible After Project Selection

_For any_ call to `onProjetoChange` where `data.criadorId` is a member of the fetched project, the fixed dialog SHALL display the creator as a pre-selected chip in the Responsáveis `<mat-select>` after the `projetoService.obter()` observable resolves.

**Validates: Requirements 2.4, 2.5**

Property 4: Preservation — Dialog Behaviour Unchanged for Non-`onProjetoChange` Paths

_For any_ dialog opening where `data.projetoId` is pre-set (project board context), the fixed dialog SHALL produce the same pre-selected assignee and form state as the original code, preserving existing board-creation flow.

**Validates: Requirements 3.3, 3.4**

Property 5: Bug Condition — Dashboard Endpoint Returns Only Active Tasks

_For any_ call to `ObterParaDashboardAsync(usuarioId)`, the fixed backend SHALL return only tasks where `Status NOT IN (Feito, Cancelado)` and `Ativo = true`, projecting only the fields in `TarefaDashboardDTO`.

**Validates: Requirements 2.6, 2.7**

Property 6: Bug Condition — Dashboard Loads Tasks and Comments in Parallel

_For any_ `DashboardComponent` initialisation, the fixed `ngOnInit` SHALL dispatch `listarDashboard()` and `listarRecentes()` concurrently via `forkJoin`, so total network latency is `max(t_tarefas, t_comentarios)` rather than their sum.

**Validates: Requirements 2.8**

Property 7: Preservation — Dashboard Data Correct After Parallelisation

_For any_ user whose active task count is ≥ 0, the fixed dashboard SHALL display the same grouped tasks and recent comments as the original code (minus `Feito`/`Cancelado` tasks, which were already filtered by `agrupar()` before the fix).

**Validates: Requirements 3.5, 3.7**

---

## Fix Implementation

### Bug 1 — `kanban.ts`

**File**: `src/TesisFlow.Web/ClientApp/src/app/features/tarefas/kanban.ts`

**Changes Required:**

1. **In `soltar`, cross-column branch**: After `transferArrayItem`, push the moved task explicitly into `itens` with `status: novoStatus` and `ordem: event.currentIndex` before calling `coletarOrdens`. Update `tarefa.ordem` to `event.currentIndex` to keep the in-memory model consistent.

2. **Add `skipId` parameter to `coletarOrdens`**: Add an optional `skipId?: number` parameter. When provided, skip the task with that `id` to avoid a duplicate entry for the already-pushed moved task.

3. **Same-column branch remains unchanged**: The existing call `this.coletarOrdens(event.container.data, novoStatus, itens)` without `skipId` is correct and must not be modified.

**Pseudocode after fix (cross-column branch):**
```
transferArrayItem(...)
tarefa = event.container.data[event.currentIndex]
tarefa.status = novoStatus
tarefa.ordem  = event.currentIndex
itens.push({ id: tarefa.id, status: novoStatus, ordem: event.currentIndex, usuarioId })
coletarOrdens(event.container.data, novoStatus, itens, skipId: tarefa.id)
statusOrigem = event.previousContainer.data[0]?.status ?? null
IF statusOrigem != null THEN
  coletarOrdens(event.previousContainer.data, statusOrigem, itens)
END IF
```

```
FUNCTION coletarOrdens(tarefas, status, itens, skipId?)
  FOR EACH (t, i) IN tarefas DO
    IF t.id = skipId THEN CONTINUE
    IF t.ordem != i THEN
      t.ordem = i
      itens.push({ id: t.id, status, ordem: i, usuarioId })
    END IF
  END FOR
END FUNCTION
```

---

### Bug 2 — `global-task-dialog.ts`

**File**: `src/TesisFlow.Web/ClientApp/src/app/shared/global-task-dialog.ts`

**Changes Required:**

1. **Remove `form.patchValue` from the synchronous body of `onProjetoChange`**.

2. **Move `form.patchValue` inside the `projetoService.obter()` subscribe callback**, after the line that sets `this.membros = this.montarMembros(projeto)`.

**Pseudocode after fix:**
```
FUNCTION onProjetoChange(projetoId, statusPreferido?)
  this.colunas = []
  this.membros = []
  this.statusSelecionado = null
  // patchValue removed from here

  projetoService.obter(projetoId).subscribe(projeto => {
    this.membros = this.montarMembros(projeto)
    form.patchValue({ responsavelIds: [data.criadorId] })  // membros ready
  })

  quadroService.listarPorProjeto(projetoId).subscribe(colunas => {
    this.colunas = colunas
    ...
  })
END FUNCTION
```

---

### Bug 3 — Backend

**Files:**
- `src/TesisFlow.Core/Servicos/Tarefas/TarefaRepositorio.cs` — new query method
- `src/TesisFlow.Modelo/DTOs/TarefaDTO.cs` — new DTO
- `src/TesisFlow.Core/Servicos/Tarefas/TarefaConsultar.cs` — new service method
- `src/TesisFlow.Api/Controllers/TarefasController.cs` — new endpoint

**Changes Required:**

1. **New DTO `TarefaDashboardDTO`** in `TarefaDTO.cs` with fields: `Id`, `Titulo`, `Chave`, `Status`, `Prioridade`, `ProjetoId`, `ProjetoNome`, `DataEntrega`, `Responsaveis: List<ResponsavelDTO>`.

2. **New repository method `ObterParaDashboardAsync(int usuarioId)`**: Query with `AsNoTracking`, filter `Ativo && Status NOT IN (Feito, Cancelado) && TarefaResponsaveis.Any(tr => tr.UsuarioId == usuarioId)`, project to `TarefaDashboardDTO` via `Select` (no `Include`).

3. **New service method `ObterParaDashboardAsync(int usuarioId)`** in `TarefaConsultar.cs` that delegates to the repository method.

4. **New controller action `GET /api/Tarefas/dashboard`** in `TarefasController.cs` that calls `_consultar.ObterParaDashboardAsync(UsuarioAtual())` and returns `Ok(tarefas)`.

---

### Bug 3 — Frontend

**Files:**
- `src/TesisFlow.Web/ClientApp/src/app/features/tarefas/tarefa.service.ts` — new service method
- `src/TesisFlow.Web/ClientApp/src/app/features/dashboard/dashboard.ts` — refactored `ngOnInit`

**Changes Required:**

1. **New `listarDashboard()` method** in `tarefa.service.ts`:
   ```
   FUNCTION listarDashboard(): Observable<Tarefa[]>
     RETURN api.get<Tarefa[]>('Tarefas/dashboard')
   END FUNCTION
   ```

2. **Refactor `ngOnInit`** to guard `meuDiaService.inicializar()` and use `forkJoin`:
   ```
   FUNCTION ngOnInit()
     IF NOT meuDiaService.inicializado() THEN
       meuDiaService.inicializar()
     END IF
     this.carregando = true
     forkJoin({
       tarefas:     tarefaService.listarDashboard(),
       comentarios: comentarioService.listarRecentes()
     }).subscribe({
       next: ({ tarefas, comentarios }) =>
         this.todasTarefas = tarefas
         this.comentariosRecentes = comentarios
         this.agrupar()
         this.carregando = false
         cdr.markForCheck()
       error: () => this.carregando = false
     })
   END FUNCTION
   ```

3. **`agrupar()` can keep its defensive `Feito`/`Cancelado` filter** — it now operates on data already filtered server-side, so the filter is a no-op but harmless.

---

## Testing Strategy

### Validation Approach

The strategy follows a two-phase approach for each bug:
1. Write tests targeting the bug condition, run them on **unfixed** code to observe failures and confirm the root cause hypothesis.
2. Apply the fix, verify that all bug-condition tests pass, and run preservation tests to confirm no regressions.

---

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate each bug on unfixed code. If the tests do not fail as predicted, the root cause hypothesis must be revisited.

**Bug 1 test cases** (run against unfixed `kanban.ts`):
1. **Empty column drop**: Simulate dragging a card to an empty column; assert `reordenar` payload contains the moved task. Expected: assertion fails because the task is absent.
2. **Drop at matching index**: Simulate dragging a card whose `ordem = 2` to index 2 in the destination column; assert payload contains the task. Expected: assertion fails.
3. **Drop at non-matching index**: Simulate dragging a card whose `ordem = 0` to index 2; assert payload contains the task with `ordem = 2`. Expected: assertion passes (this input is outside the bug condition).

**Bug 2 test cases** (run against unfixed `global-task-dialog.ts`):
1. **Project change triggers patch before membros**: Spy on `form.patchValue`; assert it is called after `this.membros` is non-empty. Expected: assertion fails (patch fires when `membros.length = 0`).
2. **Pre-set project (board context)**: Assert that the assignee chip is visible when `data.projetoId` is pre-set. Expected: assertion passes (not in bug condition).

**Bug 3 test cases** (run against unfixed backend/frontend):
1. **Status filtering**: Assert that `ObterPorResponsavelAsync` returns no tasks with `Status = Feito`. Expected: assertion fails (Feito tasks are returned).
2. **Sequential vs parallel calls**: Measure whether `listarRecentes()` starts before `listarPorResponsavel()` completes. Expected: sequential execution confirmed.

**Expected Counterexamples:**
- Bug 1: Reorder payload missing the moved task; `PUT /api/Tarefas/reordenar` returns 500.
- Bug 2: `form.patchValue` fires with zero options in `membros`; `<mat-select>` displays empty.
- Bug 3: HTTP response for `/api/Tarefas/listarPorResponsavel` includes tasks with `Status IN (Feito, Cancelado)`; network waterfall shows sequential requests.

---

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode (Bug 1):**
```
FOR ALL event WHERE isBugCondition_1(event) DO
  payload := soltar_fixed(event).itens
  ASSERT payload.some(item => item.id = movedTask.id AND item.status = novoStatus)
END FOR
```

**Pseudocode (Bug 2):**
```
FOR ALL state WHERE isBugCondition_2(state) DO
  onProjetoChange_fixed(projetoId)
  // after subscribe resolves:
  ASSERT form.value.responsavelIds = [data.criadorId]
  ASSERT membros.length > 0
END FOR
```

**Pseudocode (Bug 3):**
```
FOR ALL context WHERE isBugCondition_3(context) DO
  result := ObterParaDashboardAsync_fixed(usuarioId)
  ASSERT NOT result.any(t => t.status IN [Feito, Cancelado])
  ASSERT result.fields SUBSET_OF TarefaDashboardDTO.fields
  ASSERT ngOnInit_fixed dispatches both calls in parallel
END FOR
```

---

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed functions produce the same results as the original.

**Pseudocode:**
```
FOR ALL event WHERE NOT isBugCondition_1(event) DO
  ASSERT soltar_original(event).itens = soltar_fixed(event).itens
END FOR

FOR ALL state WHERE NOT isBugCondition_2(state) DO
  ASSERT globalDialog_original(state).formValue = globalDialog_fixed(state).formValue
END FOR

FOR ALL context WHERE NOT isBugCondition_3(context) DO
  ASSERT dashboard_original(context).displayedTasks = dashboard_fixed(context).displayedTasks
END FOR
```

**Testing Approach**: Property-based testing is recommended for Bugs 1 and 3 because:
- Bug 1: The input space (column size × card index) is large; PBT generates many `(ordem, currentIndex)` pairs automatically.
- Bug 3: Many task-count and status combinations exist; PBT can verify that the filtered result is always a subset of the full result with correct status values.

**Test Cases:**
1. **Same-column reorder preservation (Bug 1)**: Generate random arrays of tasks with arbitrary `ordem` values, perform same-column moves, assert payload matches the original `coletarOrdens` output.
2. **Board-context dialog preservation (Bug 2)**: Assert that opening the dialog with `data.projetoId` pre-set still shows the creator selected, identical to original behaviour.
3. **Active task set preservation (Bug 3)**: For a dataset containing active and completed tasks, assert the new endpoint returns exactly the same active-task rows as the old endpoint filtered by `agrupar()`.

---

### Unit Tests

- **Bug 1**: Test `coletarOrdens` directly with a task array where `t.ordem = i` for some entries; assert those entries are skipped when `skipId` is absent and skipped by id when `skipId` matches.
- **Bug 1**: Test `soltar` with cross-column drops to an empty container; assert the returned `TarefaMove[]` contains the moved task with correct `status` and `ordem`.
- **Bug 2**: Test `onProjetoChange` with a mock `projetoService`; assert `patchValue` is called only after the mock observable emits.
- **Bug 3**: Unit test `ObterParaDashboardAsync` with an in-memory EF Core context; assert no `Feito` or `Cancelado` tasks are returned.
- **Bug 3**: Assert the projected DTO does not include `Categoria`, `Criador`, or `Sprint` fields.

### Property-Based Tests

- **Property 1 (cross-column always includes moved task)**: For any `(previousIndex, currentIndex, columnASize, columnBSize)`, if `previousContainer !== container`, the moved task appears in `itens` with `status = novoStatus`.
- **Property 2 (same-column preservation)**: For any column of `n` tasks with arbitrary `ordem` values, a same-column move produces a payload identical to calling the original `coletarOrdens`.
- **Property 5 (dashboard status filter)**: For any list of tasks with mixed statuses, `ObterParaDashboardAsync` returns a list where every element has `status NOT IN (Feito, Cancelado)`.

### Integration Tests

- **Bug 1**: Full drag-and-drop to an empty column in a live Kanban board; assert `PUT /api/Tarefas/reordenar` returns HTTP 200 and the task's `Status` is updated in the database.
- **Bug 2**: Open the global "Criar +" dialog, select a project, and assert the Responsáveis chip for the logged-in user is visible in the DOM.
- **Bug 3**: Load the dashboard with a seeded user who has tasks in `Feito` and `Backlog` status; assert the network response for `GET /api/Tarefas/dashboard` contains only `Backlog` tasks, and the page finishes loading within an acceptable threshold.
- **Bug 3**: Assert that navigating away from and back to the dashboard does not trigger a second `meuDia` initialisation request.
