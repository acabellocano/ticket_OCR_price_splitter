const categories = ["Alex", "Paco", "Alex+Paco", "Común Piso", "Común x3", "Duda", "Narixa", "Marina"];
const storageKey = "ticket-splitter-assignments-v1";

let tickets = [];
let allItems = [];

function parsePrice(text) {
  const normalized = text.replace(".", "").replace(",", ".");
  return Number.parseFloat(normalized);
}

function parseTickets(markdownText) {
  const sections = markdownText
    .split(/^## /m)
    .filter(Boolean)
    .map((section) => section.trim());

  const tickets = [];
  const items = [];

  sections.forEach((section, ticketIndex) => {
    const headingMatch = section.match(/^Ticket.*?\(Total:\s*([0-9,]+)\s*€\)\s*-\s*([A-Za-zÁÉÍÓÚáéíóúÑñ]+).*$/m);
    if (!headingMatch) return;

    const [, totalText, payerRaw] = headingMatch;
    const ticketLabel = section.split("\n")[0].replace(/^Ticket\s+/, "").trim();
    const payer = payerRaw.toLowerCase() === "alex" ? "Alex" : payerRaw.toLowerCase() === "paco" ? "Paco" : payerRaw;
    const ticketTotal = parsePrice(totalText);
    const lines = section
      .split("\n")
      .slice(1)
      .map((line) => line.trim())
      .filter(Boolean);

    const ticket = {
      id: ticketIndex,
      title: ticketLabel,
      payer,
      total: ticketTotal,
      items: [],
    };

    lines.forEach((line, itemIndex) => {
      const itemMatch = line.match(/^(.+?)\s*:\s*([0-9,]+)\s*€$/);
      if (!itemMatch) return;
      const [, name, amountText] = itemMatch;
      const item = {
        id: `${ticketIndex}-${itemIndex}`,
        ticketId: ticketIndex,
        ticketTitle: ticket.title,
        payer,
        name: name.trim(),
        price: parsePrice(amountText),
      };
      ticket.items.push(item);
      items.push(item);
    });

    tickets.push(ticket);
  });

  return { tickets, items };
}

async function loadMarkdown() {
  try {
    const response = await fetch("tickets_POST_descuentos.md");
    const markdown = await response.text();
    const data = parseTickets(markdown);
    tickets = data.tickets;
    allItems = data.items;
    state.currentIndex = 0;
    render();
  } catch (error) {
    console.error(error);
    ticketLabel.textContent = "No se pudo cargar el archivo";
    productTitle.textContent = "Revisa que exista tickets_POST_descuentos.md";
    ticketOwner.textContent = "";
    priceValue.textContent = "";
  }
}

const state = {
  currentIndex: 0,
  assignments: JSON.parse(localStorage.getItem(storageKey) || "{}"),
};

const progressText = document.getElementById("progressText");
const assignedText = document.getElementById("assignedText");
const progressBar = document.getElementById("progressBar");
const ticketLabel = document.getElementById("ticketLabel");
const productTitle = document.getElementById("productTitle");
const ticketOwner = document.getElementById("ticketOwner");
const priceValue = document.getElementById("priceValue");
const buttonsGrid = document.getElementById("buttonsGrid");
const ticketNav = document.getElementById("ticketNav");
const prevButton = document.getElementById("prevButton");
const nextButton = document.getElementById("nextButton");
const resetButton = document.getElementById("resetButton");
const ticketSummary = document.getElementById("ticketSummary");
const totalsSummary = document.getElementById("totalsSummary");

function formatEuro(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function persistAssignments() {
  localStorage.setItem(storageKey, JSON.stringify(state.assignments));
}

function getCurrentItem() {
  return allItems[state.currentIndex];
}

function getNextItemIndex(currentIndex) {
  const currentItem = allItems[currentIndex];
  if (!currentItem) return currentIndex;

  const currentTicket = tickets.find((ticket) => ticket.id === currentItem.ticketId);
  if (!currentTicket) return currentIndex + 1 < allItems.length ? currentIndex + 1 : currentIndex;

  const currentPosition = currentTicket.items.findIndex((item) => item.id === currentItem.id);
  if (currentPosition >= 0 && currentPosition < currentTicket.items.length - 1) {
    const nextItemId = currentTicket.items[currentPosition + 1].id;
    return allItems.findIndex((item) => item.id === nextItemId);
  }

  const nextTicket = tickets.find((ticket) => ticket.id > currentItem.ticketId);
  if (nextTicket) {
    return allItems.findIndex((item) => item.ticketId === nextTicket.id);
  }

  return currentIndex + 1 < allItems.length ? currentIndex + 1 : currentIndex;
}

function renderProgress() {
  const total = allItems.length;
  const assigned = Object.values(state.assignments).filter(Boolean).length;
  const percent = total ? Math.round((assigned / total) * 100) : 0;

  progressText.textContent = `Producto ${state.currentIndex + 1} de ${total}`;
  assignedText.textContent = `${assigned} de ${total} asignados`;
  progressBar.style.width = `${percent}%`;
}

function renderTicketNavigation() {
  ticketNav.innerHTML = "";
  tickets.forEach((ticket, index) => {
    const button = document.createElement("button");
    button.className = `ticket-nav-btn ${getCurrentItem()?.ticketId === ticket.id ? "active" : ""}`;
    button.textContent = `Ticket ${index + 1}`;
    button.addEventListener("click", () => {
      const targetIndex = allItems.findIndex((item) => item.ticketId === ticket.id);
      if (targetIndex >= 0) {
        state.currentIndex = targetIndex;
        render();
      }
    });
    ticketNav.appendChild(button);
  });
}

function renderCurrentItem() {
  const item = getCurrentItem();
  if (!item) {
    ticketLabel.textContent = "No hay datos";
    productTitle.textContent = "Añade productos al markdown para empezar";
    ticketOwner.textContent = "";
    priceValue.textContent = "";
    buttonsGrid.innerHTML = "";
    ticketNav.innerHTML = "";
    return;
  }

  ticketLabel.textContent = `${item.ticketTitle}`;
  productTitle.textContent = item.name;
  ticketOwner.textContent = `Pagado por ${item.payer}`;
  priceValue.textContent = formatEuro(item.price);

  buttonsGrid.innerHTML = "";
  categories.forEach((category) => {
    const button = document.createElement("button");
    button.className = `category-btn ${state.assignments[item.id] === category ? "active" : ""}`;
    button.textContent = category;
    button.addEventListener("click", () => {
      if (state.assignments[item.id] === category) {
        delete state.assignments[item.id];
        persistAssignments();
        render();
        return;
      }

      state.assignments[item.id] = category;
      persistAssignments();
      state.currentIndex = getNextItemIndex(state.currentIndex);
      render();
    });
    buttonsGrid.appendChild(button);
  });
}

function buildTicketSummary() {
  const sections = tickets.map((ticket) => {
    const categoryTotals = categories.reduce((acc, category) => {
      acc[category] = 0;
      return acc;
    }, {});

    ticket.items.forEach((item) => {
      const category = state.assignments[item.id];
      if (category) {
        categoryTotals[category] += item.price;
      }
    });

    const categoryChips = Object.entries(categoryTotals)
      .filter(([, value]) => value > 0)
      .map(([category, value]) => `<span class="category-pill">${category}: ${formatEuro(value)}</span>`);

    const pendingCount = ticket.items.filter((item) => !state.assignments[item.id]).length;
    return `
      <div class="summary-item">
        <h3>${ticket.title}</h3>
        <div>Pagado por ${ticket.payer}</div>
        <div class="badge">${pendingCount} sin asignar</div>
        <div class="category-row">${categoryChips.join("") || '<span class="category-pill">Sin asignaciones aún</span>'}</div>
      </div>
    `;
  });

  return sections.join("");
}

function buildTotalsSummary() {
  const alexTotals = categories.reduce((acc, category) => {
    acc[category] = 0;
    return acc;
  }, {});
  const pacoTotals = categories.reduce((acc, category) => {
    acc[category] = 0;
    return acc;
  }, {});

  allItems.forEach((item) => {
    const category = state.assignments[item.id];
    if (!category) return;

    if (item.payer === "Alex") {
      alexTotals[category] += item.price;
    } else if (item.payer === "Paco") {
      pacoTotals[category] += item.price;
    }
  });

  const renderGroup = (title, totals) => `
    <div class="totals-item">
      <h3>${title}</h3>
      <div class="category-row">
        ${categories
          .map((category) => `<span class="category-pill">${category}: ${formatEuro(totals[category])}</span>`)
          .join("")}
      </div>
    </div>
  `;

  return `${renderGroup("Tickets pagados por Alex", alexTotals)}${renderGroup("Ticket pagado por Paco", pacoTotals)}`;
}

function renderSummary() {
  ticketSummary.innerHTML = `<div class="summary-list">${buildTicketSummary()}</div>`;
  totalsSummary.innerHTML = `<div class="totals-list">${buildTotalsSummary()}</div>`;
}

function render() {
  renderProgress();
  renderTicketNavigation();
  renderCurrentItem();
  renderSummary();
}

prevButton.addEventListener("click", () => {
  state.currentIndex = (state.currentIndex - 1 + allItems.length) % allItems.length;
  render();
});

nextButton.addEventListener("click", () => {
  state.currentIndex = getNextItemIndex(state.currentIndex);
  render();
});

resetButton.addEventListener("click", () => {
  state.assignments = {};
  persistAssignments();
  render();
});

loadMarkdown();
