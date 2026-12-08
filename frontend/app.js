const API = window.location.origin;
let map;
let markers = [];
let streetLayer;
let satelliteLayer;
let satelliteLabels;
let recoveryCircles = [];

function recoveryStyle(value) {
  if (value >= 0.10) return {color:"#22a06b",name:"Сайн"};
  if (value >= 0.05) return {color:"#d6a94a",name:"Дунд"};
  return {color:"#cf6356",name:"Сул"};
}

async function loadMines() {
  const response = await fetch(`${API}/mines`);
  if (!response.ok) throw new Error("Уурхайн жагсаалт ачаалсангүй");
  const mines = await response.json();
  document.getElementById("mineCount").textContent = mines.length;
  const list = document.getElementById("mineList");
  list.innerHTML = mines.map((mine, index) => `
    <article class="mine-item ${index === 0 ? "active" : ""}" data-id="${mine.id}">
      <div class="mine-icon">◇</div>
      <div class="mine-info"><strong>${mine.name}</strong><small>${mine.status} · ${mine.lat.toFixed(2)}, ${mine.lon.toFixed(2)}</small></div>
      <span class="priority">${mine.priority_score.toFixed(2)}</span>
    </article>`).join("");
  document.querySelectorAll(".mine-item").forEach(item => item.addEventListener("click", () => selectMine(item.dataset.id)));
  mines.forEach(mine => {
    const recovery = recoveryStyle(mine.ndvi_recovery);
    const radiusMeters = Math.max(180, Math.sqrt(mine.area_km2["2025"] * 1_000_000 / Math.PI));
    const recoveredRadius = radiusMeters * Math.min(0.95, 0.35 + mine.ndvi_recovery * 3);
    const recoveryCircle = L.circle([mine.lat, mine.lon], {
      radius:recoveredRadius,
      color:recovery.color,
      weight:2,
      fillColor:recovery.color,
      fillOpacity:.30,
      opacity:.95,
      dashArray:"5 4"
    }).addTo(map);
    recoveryCircle.bindPopup(`<strong>Нөхөн сэргээлт: ${recovery.name}</strong><br>NDVI recovery: ${mine.ndvi_recovery.toFixed(2)}<br><small>Бодит гео хязгаар биш, тооцоолсон үзүүлэлтийн бүс.</small>`);
    recoveryCircles.push(recoveryCircle);

    const marker = L.circleMarker([mine.lat, mine.lon], {
      radius:8,
      color:"#ffffff",
      weight:2,
      fillColor:"#78a84a",
      fillOpacity:.95
    }).addTo(map);
    marker.bindTooltip(mine.name, {direction:"top",offset:[0,-8],opacity:.95});
    marker.bindPopup(`<strong>${mine.name}</strong><br>Эрэмбэ: ${mine.priority_score.toFixed(2)}<br>Талбай: ${mine.area_km2["2025"].toFixed(1)} км²`);
    marker.on("click", () => selectMine(mine.id));
    markers.push({id:mine.id, marker});
  });
  if (mines.length > 0) {
    selectMine(mines[0].id);
  }
}

async function selectMine(id) {
  document.querySelectorAll(".mine-item").forEach(item => item.classList.toggle("active", item.dataset.id === id));
  const [mineResponse, explainResponse] = await Promise.all([
    fetch(`${API}/mines/${id}`),
    fetch(`${API}/explain/${id}`, {method:"POST"})
  ]);
  const mine = await mineResponse.json();
  const explanation = await explainResponse.json();
  const recovery = recoveryStyle(mine.ndvi_recovery);
  const card = document.getElementById("detailCard");
  card.innerHTML = `<button class="close" aria-label="Close" onclick="this.parentElement.style.display='none'">×</button>
    <span class="eyebrow">${mine.status}</span><h2>${mine.name}</h2>
    <div class="metric-grid">
      <div class="metric"><small>Талбай</small><strong>${mine.area_km2["2025"].toFixed(1)} км²</strong></div>
      <div class="metric"><small>Өөрчлөлт</small><strong>+${mine.change_pct.toFixed(1)}%</strong></div>
      <div class="metric"><small>Эрэмбэ</small><strong>${mine.priority_score.toFixed(2)}</strong></div>
      <div class="metric recovery-metric" style="border-left:4px solid ${recovery.color}"><small>Сэргээлт</small><strong>${recovery.name}</strong></div>
    </div>
    <p class="explanation">${explanation.explanation}</p>`;
  card.style.display = "block";
  map.flyTo([mine.lat, mine.lon], 16, {duration:.8, easeLinearity:.25});
}

document.querySelectorAll("nav button").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("nav button").forEach(item => item.classList.remove("nav-active"));
  button.classList.add("nav-active");
  document.getElementById("dashboardView").classList.toggle("hidden", button.dataset.view !== "dashboard");
  document.getElementById("predictionView").classList.toggle("hidden", button.dataset.view !== "prediction");
  if (button.dataset.view === "dashboard") setTimeout(() => map.invalidateSize(), 50);
}));

document.getElementById("pixelForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.target);
  const payload = {};
  for (const [key, value] of form.entries()) payload[key] = Number(value);
  const result = document.getElementById("predictionResult");
  result.innerHTML = "<span class='eyebrow'>Загварын үр дүн</span><h2>Уншиж байна...</h2>";
  try {
    const response = await fetch(`${API}/predict`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Үнэлгээ амжилтгүй");
    result.innerHTML = `<span class="eyebrow">Загварын үр дүн</span>
      <div class="prob">${Math.round(data.mine_probability * 100)}%</div>
      <span class="badge">${data.label_text}</span>
      <p>Уурхай байх магадлал. Cutoff: ${data.threshold}</p>`;
  } catch (error) {
    result.innerHTML = `<span class="eyebrow">Алдаа</span><h2>Үнэлгээ амжилтгүй</h2><p>${error.message}</p>`;
  }
});

map = L.map("map", {
  zoomControl:true,
  minZoom:5,
  maxZoom:19,
  scrollWheelZoom:true,
  doubleClickZoom:true,
  touchZoom:true
}).setView([43.0,106.0], 10);
L.control.scale({imperial:false,metric:true}).addTo(map);

satelliteLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {attribution:"Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics"}
);
satelliteLabels = L.tileLayer(
  "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  {attribution:"Esri"}
);
streetLayer = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {attribution:"© OpenStreetMap"}
);

satelliteLayer.addTo(map);
satelliteLabels.addTo(map);

document.querySelectorAll(".map-layer").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".map-layer").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  if (button.dataset.layer === "satellite") {
    map.removeLayer(streetLayer);
    satelliteLayer.addTo(map);
    satelliteLabels.addTo(map);
  } else {
    map.removeLayer(satelliteLayer);
    map.removeLayer(satelliteLabels);
    streetLayer.addTo(map);
  }
}));
loadMines().catch(error => {
  document.getElementById("mineList").innerHTML = `<p style="padding:18px">${error.message}</p>`;
});
