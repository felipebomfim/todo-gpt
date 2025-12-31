(() => {
	const STORAGE_KEY = "todo_frontonly_v1";

	const form = document.getElementById("form");
	const input = document.getElementById("newTask");
	const search = document.getElementById("search");
	const list = document.getElementById("list");
	const count = document.getElementById("count");
	const toggleAllBtn = document.getElementById("toggleAll");
	const clearDoneBtn = document.getElementById("clearDone");

	const filterButtons = Array.from(
		document.querySelectorAll("[data-filter]")
	);

	/** @type {{ id: string, text: string, done: boolean, createdAt: number }[]} */
	let tasks = load();
	let filter = "all"; // all | active | done
	let query = "";
	let editingId = null;

	function uid() {
		return Math.random().toString(16).slice(2) + Date.now().toString(16);
	}

	function save() {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
	}

	function load() {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return raw ? JSON.parse(raw) : [];
		} catch {
			return [];
		}
	}

	function formatDate(ts) {
		const d = new Date(ts);
		return d.toLocaleString("pt-BR", {
			dateStyle: "medium",
			timeStyle: "short",
		});
	}

	function setFilter(next) {
		filter = next;
		for (const btn of filterButtons) {
			const isActive = btn.dataset.filter === next;
			btn.classList.toggle("active", isActive);
			btn.setAttribute("aria-selected", String(isActive));
		}
		render();
	}

	function matchesFilter(t) {
		if (filter === "active") return !t.done;
		if (filter === "done") return t.done;
		return true;
	}

	function matchesQuery(t) {
		if (!query) return true;
		return t.text.toLowerCase().includes(query);
	}

	function getVisibleTasks() {
		return tasks.filter((t) => matchesFilter(t) && matchesQuery(t));
	}

	function updateCount() {
		const total = tasks.length;
		const done = tasks.filter((t) => t.done).length;
		const active = total - done;
		count.textContent = `${total} total • ${active} ativas • ${done} concluídas`;
	}

	function createEmpty() {
		const li = document.createElement("li");
		li.className = "empty";
		li.textContent = "Nada aqui ainda. Adicione uma tarefa acima 🙂";
		return li;
	}

	function createItem(task) {
		const li = document.createElement("li");
		li.className = `item${task.done ? " done" : ""}`;
		li.draggable = editingId === null; // bloquear drag enquanto edita
		li.dataset.id = task.id;

		// drag events
		li.addEventListener("dragstart", () => li.classList.add("dragging"));
		li.addEventListener("dragend", () => li.classList.remove("dragging"));

		const check = document.createElement("button");
		check.type = "button";
		check.className = "check";
		check.setAttribute(
			"aria-label",
			task.done ? "Marcar como ativa" : "Marcar como concluída"
		);
		check.innerHTML = `<span>✓</span>`;
		check.addEventListener("click", () => toggleDone(task.id));

		const textBox = document.createElement("div");
		textBox.className = "text";

		if (editingId === task.id) {
			const editRow = document.createElement("div");
			editRow.className = "editRow";

			const editInput = document.createElement("input");
			editInput.type = "text";
			editInput.value = task.text;
			editInput.maxLength = 120;
			editInput.setAttribute("aria-label", "Editar tarefa");

			const saveBtn = document.createElement("button");
			saveBtn.type = "button";
			saveBtn.className = "btn primary";
			saveBtn.textContent = "Salvar";

			editRow.append(editInput, saveBtn);
			textBox.appendChild(editRow);

			const sub = document.createElement("div");
			sub.className = "sub";
			sub.textContent = `Criada em ${formatDate(
				task.createdAt
			)} • Esc para cancelar`;
			textBox.appendChild(sub);

			// foco + atalhos
			queueMicrotask(() => {
				editInput.focus();
				editInput.setSelectionRange(
					editInput.value.length,
					editInput.value.length
				);
			});

			function saveEdit() {
				const next = editInput.value.trim();
				if (!next) return; // não deixa vazio
				updateText(task.id, next);
				editingId = null;
				render();
			}

			function cancelEdit() {
				editingId = null;
				render();
			}

			saveBtn.addEventListener("click", saveEdit);
			editInput.addEventListener("keydown", (e) => {
				if (e.key === "Enter") saveEdit();
				if (e.key === "Escape") cancelEdit();
			});
		} else {
			const label = document.createElement("div");
			label.className = "label";
			label.textContent = task.text;

			// double click para editar
			label.addEventListener("dblclick", () => {
				editingId = task.id;
				render();
			});

			const sub = document.createElement("div");
			sub.className = "sub";
			sub.textContent = `Criada em ${formatDate(task.createdAt)}`;

			textBox.append(label, sub);
		}

		const actions = document.createElement("div");
		actions.className = "actions";

		const edit = document.createElement("button");
		edit.type = "button";
		edit.className = "iconBtn";
		edit.title = "Editar";
		edit.setAttribute("aria-label", "Editar");
		edit.textContent = "✎";
		edit.addEventListener("click", () => {
			editingId = task.id;
			render();
		});

		const del = document.createElement("button");
		del.type = "button";
		del.className = "iconBtn danger";
		del.title = "Remover";
		del.setAttribute("aria-label", "Remover");
		del.textContent = "🗑";
		del.addEventListener("click", () => removeTask(task.id));

		actions.append(edit, del);

		li.append(check, textBox, actions);
		return li;
	}

	function render() {
		updateCount();

		list.innerHTML = "";
		const visible = getVisibleTasks();

		if (visible.length === 0) {
			list.appendChild(createEmpty());
			return;
		}

		for (const t of visible) {
			list.appendChild(createItem(t));
		}
	}

	// CRUD
	function addTask(text) {
		tasks.unshift({ id: uid(), text, done: false, createdAt: Date.now() });
		save();
		render();
	}

	function removeTask(id) {
		tasks = tasks.filter((t) => t.id !== id);
		if (editingId === id) editingId = null;
		save();
		render();
	}

	function toggleDone(id) {
		const t = tasks.find((x) => x.id === id);
		if (!t) return;
		t.done = !t.done;
		save();
		render();
	}

	function updateText(id, text) {
		const t = tasks.find((x) => x.id === id);
		if (!t) return;
		t.text = text;
		save();
	}

	function toggleAll() {
		if (tasks.length === 0) return;
		const allDone = tasks.every((t) => t.done);
		for (const t of tasks) t.done = !allDone;
		save();
		render();
	}

	function clearDone() {
		tasks = tasks.filter((t) => !t.done);
		editingId = null;
		save();
		render();
	}

	// Drag & Drop (reordena lista geral respeitando filtro/busca com cuidado)
	list.addEventListener("dragover", (e) => {
		e.preventDefault();
		const dragging = list.querySelector(".dragging");
		if (!dragging) return;

		const after = getDragAfterElement(list, e.clientY);
		if (after == null) list.appendChild(dragging);
		else list.insertBefore(dragging, after);
	});

	list.addEventListener("drop", () => {
		// reconstrói tasks na nova ordem considerando a lista visível
		const idsInDom = Array.from(list.querySelectorAll(".item")).map(
			(el) => el.dataset.id
		);

		// Se não tem itens (ex: empty), ignora
		if (idsInDom.length === 0) return;

		// Pegamos a ordem anterior dos não-visíveis e encaixamos os visíveis reordenados
		const visibleIds = new Set(idsInDom);

		const visibleTasks = idsInDom
			.map((id) => tasks.find((t) => t.id === id))
			.filter(Boolean);
		const hiddenTasks = tasks.filter((t) => !visibleIds.has(t.id));

		// Mantém hiddenTasks na ordem original, mas coloca visibleTasks na frente (como render faz)
		// Para evitar "surpresas", vamos reconstruir assim:
		// 1) Começa pela ordem atual renderizada: visibleTasks
		// 2) Depois adiciona os hiddenTasks preservando posição relativa entre si
		tasks = [...visibleTasks, ...hiddenTasks];

		save();
		render();
	});

	function getDragAfterElement(container, y) {
		const items = [...container.querySelectorAll(".item:not(.dragging)")];
		let closest = { offset: Number.NEGATIVE_INFINITY, element: null };

		for (const child of items) {
			const box = child.getBoundingClientRect();
			const offset = y - box.top - box.height / 2;
			if (offset < 0 && offset > closest.offset) {
				closest = { offset, element: child };
			}
		}
		return closest.element;
	}

	// eventos UI
	form.addEventListener("submit", (e) => {
		e.preventDefault();
		const text = input.value.trim();
		if (!text) return;
		addTask(text);
		input.value = "";
		input.focus();
	});

	search.addEventListener("input", () => {
		query = search.value.trim().toLowerCase();
		render();
	});

	for (const btn of filterButtons) {
		btn.addEventListener("click", () => setFilter(btn.dataset.filter));
	}

	toggleAllBtn.addEventListener("click", toggleAll);
	clearDoneBtn.addEventListener("click", clearDone);

	// tecla ESC global: se estiver editando, cancela
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && editingId !== null) {
			editingId = null;
			render();
		}
	});

	// first render
	render();
})();
