
/* =========================================
   WEBGIS MINAHASA SELATAN
========================================= */

/* 1. INISIALISASI PETA */

const map = L.map("map").setView([1.18, 124.55], 10);

const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);


/* 2. VARIABEL */

let features = [];
let filtered = [];
let selectedFeature = null;
let bufferLayer = null;
let distanceLine = null;
let bufferMode = false;
let charts = {};
let districtStats = {};
let themeMode = "total";
let originalBounds = null;
let fallbackFullscreen = false;


/* 3. MARKER CLUSTER */

const cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    disableClusteringAtZoom: 15,
    maxClusterRadius: 50
});

map.addLayer(cluster);


/* 4. LAYER BATAS */

const boundaryKab = L.geoJSON(null, {
    style: {
        color: "#d04b48",
        weight: 2.5,
        fillOpacity: 0.02
    }
});

const boundaryKec = L.geoJSON(null, {
    style: {
        color: "#537fba",
        weight: 1,
        fillOpacity: 0.01
    }
});


/* 5. PETA TEMATIK */

const districtLayer = L.geoJSON(null, {
    style: districtStyle,

    onEachFeature: function(feature, layer) {
        const name = districtName(feature.properties);
        const stats = districtStats[normalizeDistrict(name)] || {};

        layer.bindPopup(`
            <div class="object-popup">
                <h3>Kecamatan ${escapeHTML(name)}</h3>
                <hr>
                <p>Total objek: <b>${stats.total || 0}</b></p>
                <p>Pendidikan: <b>${stats.Pendidikan || 0}</b></p>
                <p>Pariwisata: <b>${stats.Pariwisata || 0}</b></p>
            </div>
        `);
    }
});


/* 6. LAYER CONTROL */

L.control.layers(
    {
        "OpenStreetMap": osm
    },
    {
        "Marker Sekolah dan Pariwisata": cluster,
        "Batas Kabupaten": boundaryKab,
        "Batas Kecamatan": boundaryKec,
        "Peta Tematik Kecamatan": districtLayer
    },
    { collapsed: true }
).addTo(map);


/* 7. FUNGSI PEMBANTU */

function $(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value ?? "-").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function getProperty(properties, names) {
    for (const name of names) {
        const key = Object.keys(properties || {}).find(
            k => k.toLowerCase() === name.toLowerCase()
        );

        if (
            key &&
            properties[key] !== null &&
            properties[key] !== undefined &&
            String(properties[key]).trim() !== ""
        ) {
            return properties[key];
        }
    }

    return "";
}


/* 8. KATEGORI */

function getCategory(feature) {
    const value = String(
        getProperty(feature.properties, ["Kategori"])
    ).trim().toLowerCase();

    if (["pendidikan", "sekolah"].includes(value)) {
        return "Pendidikan";
    }

    if (["pariwisata", "wisata"].includes(value)) {
        return "Pariwisata";
    }

    return "";
}


/* 9. NAMA OBJEK */

function getObjectName(feature) {
    return getProperty(feature.properties, [
        "Nama", "NAMA", "NAMA_OBJ", "NAMOBJ"
    ]) || "Tanpa Nama";
}


/* 10. KECAMATAN */

function normalizeDistrict(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/^kec\.?\s*/i, "")
        .replace(/kecamatan/gi, "")
        .replace(/[^a-z0-9]/g, "")
        .trim();
}

function districtFrom(feature) {
    const raw = String(
        getProperty(feature.properties, [
            "Desa_Kecam",
            "KECAMATAN",
            "Kecamatan",
            "WADMKC"
        ])
    ).trim();

    if (!raw) return "";

    const match = raw.match(/kec\.?\s*([^,]+)/i);

    if (match) return match[1].trim();

    if (raw.includes(",")) {
        const parts = raw.split(",");
        return parts[parts.length - 1].trim();
    }

    return raw;
}

function districtName(properties) {
    return getProperty(properties, [
        "WADMKC", "NAMOBJ", "name"
    ]) || "Tidak Diketahui";
}


/* 11. KOORDINAT */

function getCoordinates(feature) {
    if (!feature.geometry ||
        feature.geometry.type !== "Point") return null;

    const coordinates = feature.geometry.coordinates;

    if (!coordinates || coordinates.length < 2) return null;

    const longitude = Number(coordinates[0]);
    const latitude = Number(coordinates[1]);

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
    ) {
        return null;
    }

    return [latitude, longitude];
}


/* 12. ICON MARKER */

function markerIcon(category) {
    const className = category === "Pendidikan"
        ? "marker-pendidikan"
        : "marker-pariwisata";

    return L.divIcon({
        className: "",
        html: `<div class="custom-marker ${className}"></div>`,
        iconSize: [17, 17],
        iconAnchor: [8, 8]
    });
}


/* 13. STATISTIK KECAMATAN */

function buildDistrictStats() {
    districtStats = {};

    features.forEach(feature => {
        const district = districtFrom(feature);
        if (!district) return;

        const key = normalizeDistrict(district);
        const category = getCategory(feature);

        if (!districtStats[key]) {
            districtStats[key] = {
                name: district,
                total: 0,
                Pendidikan: 0,
                Pariwisata: 0
            };
        }

        districtStats[key].total++;
        districtStats[key][category]++;
    });
}


/* 14. STYLE TEMATIK */

function districtStyle(feature) {
    const name = districtName(feature.properties);
    const stats = districtStats[normalizeDistrict(name)];

    const value = stats ? (stats[themeMode] || 0) : 0;

    const values = Object.values(districtStats).map(
        item => item[themeMode] || 0
    );

    const maximum = Math.max(1, ...values);

    let fillColor = "#dce7e2";

    if (value > 0) {
        if (value / maximum > 0.66) {
            fillColor = "#176b55";
        } else if (value / maximum > 0.33) {
            fillColor = "#78ae8e";
        } else {
            fillColor = "#c7dfc9";
        }
    }

    return {
        color: "#54786c",
        weight: 1.2,
        fillColor,
        fillOpacity: value > 0 ? 0.7 : 0.08
    };
}


/* 15. POPUP INFORMASI */

function createMarker(feature) {
    const properties = feature.properties || {};
    const category = getCategory(feature);
    const coordinates = getCoordinates(feature);

    if (!coordinates || !category) return null;

    const name = getObjectName(feature);

    const address = getProperty(properties, [
        "Alamat", "ALAMAT"
    ]);

    const location = getProperty(properties, [
        "Desa_Kecam", "DESA_KEL", "Desa", "Kelurahan"
    ]);

    const district = districtFrom(feature);

    const subcategory = getProperty(properties, [
        "SUB_KAT", "Subkategori", "Sub_Kat"
    ]);

    const source = getProperty(properties, [
        "Sumber_Dat", "Sumber_Data", "Sumber"
    ]);

    const description = category === "Pendidikan"
        ? "Objek ini merupakan fasilitas pendidikan yang terdata di Kabupaten Minahasa Selatan."
        : "Objek ini merupakan lokasi pariwisata yang terdata di Kabupaten Minahasa Selatan.";

    const marker = L.marker(coordinates, {
        icon: markerIcon(category)
    });

    marker.featureData = feature;

    marker.bindTooltip(escapeHTML(name), {
        permanent: true,
        direction: "right",
        offset: [7, 0],
        className: category === "Pendidikan"
            ? "object-label label-pendidikan"
            : "object-label label-pariwisata"
    });

    marker.bindPopup(`
        <div class="object-popup">

            <div class="popup-category">
                ${escapeHTML(category)}
            </div>

            <h3>${escapeHTML(name)}</h3>

            <p class="popup-description">
                ${description}
            </p>

            <hr>

            <div class="popup-info">

                <div>
                    <span>Subkategori</span>
                    <b>${escapeHTML(subcategory || "-")}</b>
                </div>

                <div>
                    <span>Desa / Kelurahan</span>
                    <b>${escapeHTML(location || "-")}</b>
                </div>

                <div>
                    <span>Kecamatan</span>
                    <b>${escapeHTML(district || "-")}</b>
                </div>

                <div>
                    <span>Alamat</span>
                    <b>${escapeHTML(address || "-")}</b>
                </div>

                <div>
                    <span>Kabupaten</span>
                    <b>Minahasa Selatan</b>
                </div>

                <div>
                    <span>Latitude</span>
                    <b>${coordinates[0].toFixed(6)}</b>
                </div>

                <div>
                    <span>Longitude</span>
                    <b>${coordinates[1].toFixed(6)}</b>
                </div>

                <div>
                    <span>Sumber Data</span>
                    <b>${escapeHTML(source || "-")}</b>
                </div>

            </div>

            <div class="popup-footer">
                Informasi berdasarkan dataset WebGIS Minahasa Selatan.
            </div>

        </div>
    `);

    marker.on("click", function() {
        selectedFeature = feature;
        updateDistanceOptions();

        if (bufferMode) {
            createBuffer(feature);
        }
    });

    return marker;
}


/* 16. FILTER DATA */

function applyFilters() {
    const keyword = $("searchInput").value.trim().toLowerCase();

    const selectedCategory = $("categoryFilter").value;
    const selectedDistrict = $("districtFilter").value;
    const selectedSub = $("subFilter").value;

    filtered = features.filter(feature => {
        const properties = feature.properties || {};

        const name = getObjectName(feature).toLowerCase();
        const category = getCategory(feature);
        const district = districtFrom(feature);

        const subcategory = String(getProperty(properties, [
            "SUB_KAT", "Subkategori", "Sub_Kat"
        ]));

        const address = String(getProperty(properties, [
            "Alamat", "Desa_Kecam"
        ])).toLowerCase();

        return (
            (!keyword ||
                name.includes(keyword) ||
                address.includes(keyword)) &&

            (selectedCategory === "Semua" ||
                category === selectedCategory) &&

            (selectedDistrict === "Semua" ||
                normalizeDistrict(district) === selectedDistrict) &&

            (selectedSub === "Semua" ||
                subcategory === selectedSub)
        );
    });

    renderMarkers();
    renderTable();

    $("mapInfo").textContent =
        `Menampilkan ${filtered.length} dari ${features.length} objek.`;
}


/* 17. MARKER */

function renderMarkers() {
    cluster.clearLayers();

    filtered.forEach(feature => {
        const marker = createMarker(feature);
        if (marker) cluster.addLayer(marker);
    });
}


/* 18. TABEL */

function renderTable() {
    const body = $("objectTable");

    $("tableInfo").textContent =
        `${filtered.length} objek sesuai filter`;

    if (!filtered.length) {
        body.innerHTML =
            '<tr><td colspan="5">Tidak ada data yang cocok.</td></tr>';
        return;
    }

    body.innerHTML = filtered.slice(0, 250).map((feature, index) => {
        const category = getCategory(feature);

        return `
            <tr>
                <td><b>${escapeHTML(getObjectName(feature))}</b></td>

                <td>
                    <span class="tag ${category.toLowerCase()}">
                        ${escapeHTML(category)}
                    </span>
                </td>

                <td>
                    ${escapeHTML(getProperty(feature.properties, [
                        "Desa_Kecam", "Alamat"
                    ]) || "-")}
                </td>

                <td>${escapeHTML(districtFrom(feature) || "-")}</td>

                <td>
                    <button class="table-action" data-index="${index}">
                        Lihat
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    body.querySelectorAll("button[data-index]").forEach(button => {
        button.addEventListener("click", function() {
            const feature = filtered[Number(button.dataset.index)];
            const coordinates = getCoordinates(feature);

            if (!coordinates) return;

            map.setView(coordinates, 16);

            cluster.eachLayer(marker => {
                if (marker.featureData === feature) {
                    marker.openPopup();
                }
            });
        });
    });
}


/* 19. FILTER DROPDOWN */

function fillFilters() {
    const districts = [
        ...new Map(
            features.map(feature => [
                normalizeDistrict(districtFrom(feature)),
                districtFrom(feature)
            ]).filter(([key, value]) => key && value)
        ).values()
    ].sort();

    districts.forEach(district => {
        $("districtFilter").add(
            new Option(district, normalizeDistrict(district))
        );
    });

    const subcategories = [
        ...new Set(
            features.map(feature => getProperty(
                feature.properties,
                ["SUB_KAT", "Subkategori", "Sub_Kat"]
            )).filter(Boolean)
        )
    ].sort();

    subcategories.forEach(sub => {
        $("subFilter").add(new Option(sub, sub));
    });
}


/* 20. STATISTIK */

function updateStatistics() {
    const education = features.filter(
        f => getCategory(f) === "Pendidikan"
    ).length;

    const tourism = features.filter(
        f => getCategory(f) === "Pariwisata"
    ).length;

    $("totalData").textContent = features.length;
    $("totalPendidikan").textContent = education;
    $("totalPariwisata").textContent = tourism;
    $("totalKecamatan").textContent =
        Object.keys(districtStats).length;
}


/* 21. GRAFIK */

function updateCharts() {
    if (!window.Chart) return;

    Object.values(charts).forEach(chart => chart.destroy());

    const education = features.filter(
        f => getCategory(f) === "Pendidikan"
    ).length;

    const tourism = features.filter(
        f => getCategory(f) === "Pariwisata"
    ).length;

    charts.category = new Chart($("categoryChart"), {
        type: "doughnut",

        data: {
            labels: ["Pendidikan", "Pariwisata"],
            datasets: [{
                data: [education, tourism],
                backgroundColor: ["#2874c8", "#ed8732"],
                borderWidth: 0
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "bottom" }
            }
        }
    });

    const topDistricts = Object.values(districtStats)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

    charts.district = new Chart($("districtChart"), {
        type: "bar",

        data: {
            labels: topDistricts.map(item => item.name),
            datasets: [{
                label: "Jumlah Objek",
                data: topDistricts.map(item => item.total),
                backgroundColor: "#39866c",
                borderRadius: 5
            }]
        },

        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: { display: false }
            },

            scales: {
                x: {
                    beginAtZero: true,
                    ticks: { precision: 0 }
                }
            }
        }
    });
}


/* 22. PETA TEMATIK */

function updateThematicMap() {
    themeMode = $("themeSelect").value;

    districtLayer.setStyle(districtStyle);

    $("themeLegend").textContent =
        themeMode === "total"
            ? "Warna menunjukkan jumlah seluruh objek."
            : `Warna menunjukkan jumlah objek ${themeMode}.`;
}


/* 23. BUFFER */

function createBuffer(feature) {
    if (!window.turf) {
        alert("Turf.js belum berhasil dimuat.");
        return;
    }

    const coordinates = getCoordinates(feature);
    if (!coordinates) return;

    const radius = Math.max(
        100,
        Math.min(50000, Number($("bufferRadius").value) || 1000)
    );

    if (bufferLayer) map.removeLayer(bufferLayer);

    const point = turf.point([
        coordinates[1],
        coordinates[0]
    ]);

    const circle = turf.buffer(point, radius / 1000, {
        units: "kilometers",
        steps: 64
    });

    bufferLayer = L.geoJSON(circle, {
        style: {
            color: "#176b55",
            weight: 2,
            fillColor: "#55b99a",
            fillOpacity: 0.2
        }
    }).addTo(map);

    const inside = features.filter(item => {
        const c = getCoordinates(item);
        if (!c) return false;

        return turf.booleanPointInPolygon(
            turf.point([c[1], c[0]]),
            circle
        );
    });

    $("analysisHint").textContent =
        `Radius ${radius.toLocaleString("id-ID")} meter. Terdapat ${inside.length} objek dalam area buffer.`;

    map.fitBounds(bufferLayer.getBounds());
}


/* 24. PILIHAN JARAK */

function updateDistanceOptions() {
    const select = $("distanceSelect");

    select.innerHTML =
        '<option value="">Pilih objek tujuan</option>';

    features.forEach((feature, index) => {
        if (feature === selectedFeature) return;

        select.add(new Option(
            `${getObjectName(feature)} (${getCategory(feature)})`,
            index
        ));
    });
}


/* 25. HITUNG JARAK */

function calculateDistance() {
    if (!selectedFeature) {
        $("distanceResult").textContent =
            "Pilih marker asal terlebih dahulu.";
        return;
    }

    const selectedIndex = $("distanceSelect").value;
    if (selectedIndex === "") return;

    if (!window.turf) {
        $("distanceResult").textContent =
            "Turf.js belum tersedia.";
        return;
    }

    const target = features[Number(selectedIndex)];

    const originCoordinates = getCoordinates(selectedFeature);
    const targetCoordinates = getCoordinates(target);

    if (!originCoordinates || !targetCoordinates) return;

    const distance = turf.distance(
        turf.point([
            originCoordinates[1],
            originCoordinates[0]
        ]),
        turf.point([
            targetCoordinates[1],
            targetCoordinates[0]
        ]),
        { units: "kilometers" }
    );

    if (distanceLine) map.removeLayer(distanceLine);

    distanceLine = L.polyline(
        [originCoordinates, targetCoordinates],
        {
            color: "#9b59b6",
            weight: 3,
            dashArray: "7 7"
        }
    ).addTo(map);

    $("distanceResult").textContent =
        `Jarak garis lurus: ${distance.toFixed(3)} km atau ${(distance * 1000).toFixed(0)} meter.`;

    map.fitBounds(distanceLine.getBounds(), {
        padding: [35, 35]
    });
}


/* 26. HAPUS ANALISIS */

function clearAnalysis() {
    if (bufferLayer) {
        map.removeLayer(bufferLayer);
        bufferLayer = null;
    }

    if (distanceLine) {
        map.removeLayer(distanceLine);
        distanceLine = null;
    }

    bufferMode = false;

    $("bufferBtn").textContent =
        "Aktifkan Analisis Buffer";

    $("analysisHint").textContent =
        "Analisis telah dibersihkan.";

    $("distanceResult").textContent =
        "Pilih lokasi asal dan tujuan untuk menghitung jarak.";
}


/* 27. DOWNLOAD FILE */

function downloadFile(filename, content, type) {
    const blob = new Blob(
        ["\ufeff", content],
        { type }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}


/* 28. EXPORT CSV */

function exportCSV() {
    const rows = features.map(feature => {
        const coordinates = getCoordinates(feature);

        return {
            Nama: getObjectName(feature),
            Kategori: getCategory(feature),
            Subkategori: getProperty(feature.properties, [
                "SUB_KAT", "Subkategori", "Sub_Kat"
            ]),
            Alamat: getProperty(feature.properties, ["Alamat"]),
            Desa: getProperty(feature.properties, [
                "Desa_Kecam", "DESA_KEL", "Desa"
            ]),
            Kecamatan: districtFrom(feature),
            Latitude: coordinates ? coordinates[0] : "",
            Longitude: coordinates ? coordinates[1] : ""
        };
    });

    const headers = Object.keys(rows[0] || {});

    const csv = [
        headers.join(","),
        ...rows.map(row =>
            headers.map(key =>
                `"${String(row[key] ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
    ].join("\n");

    downloadFile(
        "data_webgis_minahasa_selatan.csv",
        csv,
        "text/csv;charset=utf-8"
    );
}


/* 29. EXPORT STATISTIK */

function exportStatistics() {
    const rows = Object.values(districtStats).map(item => ({
        Kecamatan: item.name,
        Total: item.total,
        Pendidikan: item.Pendidikan,
        Pariwisata: item.Pariwisata
    }));

    const headers = [
        "Kecamatan", "Total", "Pendidikan", "Pariwisata"
    ];

    const csv = [
        headers.join(","),
        ...rows.map(row =>
            headers.map(key => `"${row[key]}"`).join(",")
        )
    ].join("\n");

    downloadFile(
        "statistik_kecamatan.csv",
        csv,
        "text/csv;charset=utf-8"
    );
}


/* 30. EXPORT GEOJSON */

function exportGeoJSON() {
    const geojson = {
        type: "FeatureCollection",
        features: features
    };

    downloadFile(
        "data_webgis.geojson",
        JSON.stringify(geojson, null, 2),
        "application/geo+json"
    );
}


/* 31. MEMUAT DATA GEOJSON */

async function loadData() {
    try {
        $("mapInfo").textContent =
            "Sedang memuat GeoJSON...";

        const responses = await Promise.all([
            fetch("./data/sekolah_pariwisata.geojson"),
            fetch("./data/Batas_Kabupaten.geojson"),
            fetch("./data/batas_kecamatan.geojson")
        ]);

        responses.forEach(response => {
            if (!response.ok) {
                throw new Error(
                    `File tidak ditemukan: ${response.url}`
                );
            }
        });

        const [
            pointData,
            kabupatenData,
            kecamatanData
        ] = await Promise.all(
            responses.map(response => response.json())
        );

        if (
            pointData.type !== "FeatureCollection" ||
            !Array.isArray(pointData.features)
        ) {
            throw new Error("Struktur GeoJSON objek tidak valid.");
        }

        features = pointData.features.filter(feature =>
            getCategory(feature) !== "" &&
            getCoordinates(feature) !== null
        );

        buildDistrictStats();
        fillFilters();
        updateStatistics();
        updateCharts();

        boundaryKab.addData(kabupatenData);
        boundaryKec.addData(kecamatanData);
        districtLayer.addData(kecamatanData);

        filtered = [...features];
        applyFilters();

        const bounds = boundaryKab.getBounds();

        if (bounds.isValid()) {
            originalBounds = bounds;
            map.fitBounds(bounds);
        } else {
            const pointBounds = cluster.getBounds();

            if (pointBounds.isValid()) {
                originalBounds = pointBounds;
                map.fitBounds(pointBounds);
            }
        }

        $("mapInfo").textContent =
            `Berhasil memuat ${features.length} objek.`;

        console.log("GeoJSON berhasil dimuat.");
        console.log("Jumlah objek:", features.length);

    } catch (error) {
        console.error("Kesalahan:", error);

        $("mapInfo").textContent =
            "Gagal memuat GeoJSON. Periksa folder data dan nama file.";
    }
}


/* 32. EVENT FILTER */

$("searchInput").addEventListener("input", applyFilters);
$("categoryFilter").addEventListener("change", applyFilters);
$("districtFilter").addEventListener("change", applyFilters);
$("subFilter").addEventListener("change", applyFilters);


/* 33. RESET FILTER */

$("resetBtn").addEventListener("click", function() {
    $("searchInput").value = "";
    $("categoryFilter").value = "Semua";
    $("districtFilter").value = "Semua";
    $("subFilter").value = "Semua";

    applyFilters();
});


/* 34. TEMA PETA */

$("themeSelect").addEventListener(
    "change",
    updateThematicMap
);


/* 35. TAMPILAN AWAL */

$("homeBtn").addEventListener("click", function() {
    if (originalBounds && originalBounds.isValid()) {
        map.fitBounds(originalBounds);
    }
});


/* 36. MODE BUFFER */

$("bufferBtn").addEventListener("click", function() {
    bufferMode = !bufferMode;

    $("bufferBtn").textContent = bufferMode
        ? "Mode Buffer Aktif"
        : "Aktifkan Analisis Buffer";

    $("analysisHint").textContent = bufferMode
        ? "Sekarang klik marker untuk membuat buffer."
        : "Mode buffer dinonaktifkan.";
});


/* 37. RADIUS BUFFER */

document.querySelectorAll("[data-radius]").forEach(button => {
    button.addEventListener("click", function() {
        $("bufferRadius").value = button.dataset.radius;
    });
});


/* 38. JARAK */

$("distanceSelect").addEventListener(
    "change",
    calculateDistance
);


/* 39. HAPUS ANALISIS */

$("clearAnalysisBtn").addEventListener(
    "click",
    clearAnalysis
);


/* 40. EXPORT */

$("exportCsvBtn").addEventListener("click", exportCSV);
$("exportStatsBtn").addEventListener("click", exportStatistics);
$("exportGeoBtn").addEventListener("click", exportGeoJSON);


/* 41. CETAK */

$("printBtn").addEventListener("click", function() {
    window.print();
});


/* =========================================
   42. FULLSCREEN WEBGIS
========================================= */

const fullscreenBtn = $("fullscreenBtn");
const mapPanel = $("mapPanel");

function isMapFullscreen() {
    return (
        document.fullscreenElement === mapPanel ||
        fallbackFullscreen
    );
}

function updateFullscreenButton() {
    fullscreenBtn.innerHTML = isMapFullscreen()
        ? "✕ Keluar Full Screen"
        : "⛶ Full Screen";

    setTimeout(() => {
        map.invalidateSize(true);
    }, 300);
}


/* MODE ALTERNATIF */

function enableFallbackFullscreen() {
    fallbackFullscreen = true;

    mapPanel.classList.add("map-fullscreen-fallback");
    document.body.classList.add("map-lock");

    updateFullscreenButton();
}

function disableFallbackFullscreen() {
    fallbackFullscreen = false;

    mapPanel.classList.remove("map-fullscreen-fallback");
    document.body.classList.remove("map-lock");

    updateFullscreenButton();
}


/* MASUK / KELUAR FULLSCREEN */

fullscreenBtn.addEventListener("click", function() {

    if (isMapFullscreen()) {

        if (document.fullscreenElement === mapPanel) {

            document.exitFullscreen().catch(error => {
                console.error("Gagal keluar fullscreen:", error);
                enableFallbackFullscreen();
            });

        } else {
            disableFallbackFullscreen();
        }

        return;
    }

    if (
        document.fullscreenEnabled &&
        typeof mapPanel.requestFullscreen === "function"
    ) {

        // Pemanggilan langsung dari klik pengguna
        mapPanel.requestFullscreen()
            .then(() => {
                updateFullscreenButton();
            })
            .catch(error => {
                console.warn(
                    "Fullscreen API tidak diizinkan:",
                    error
                );

                enableFallbackFullscreen();
            });

    } else {

        enableFallbackFullscreen();
    }
});


/* SINKRONISASI BROWSER */

document.addEventListener("fullscreenchange", function() {

    if (document.fullscreenElement !== mapPanel) {

        if (!fallbackFullscreen) {
            mapPanel.classList.remove(
                "map-fullscreen-fallback"
            );

            document.body.classList.remove("map-lock");
        }
    }

    updateFullscreenButton();
});


/* PENANGANAN ERROR */

document.addEventListener("fullscreenerror", function() {
    enableFallbackFullscreen();
});


/* KELUAR DENGAN ESC */

document.addEventListener("keydown", function(event) {

    if (
        event.key === "Escape" &&
        fallbackFullscreen
    ) {
        disableFallbackFullscreen();
    }
});


/* UKURAN PETA */

window.addEventListener("resize", function() {
    setTimeout(() => {
        map.invalidateSize(true);
    }, 300);
});

window.addEventListener("orientationchange", function() {
    setTimeout(() => {
        map.invalidateSize(true);
    }, 500);
});


/* 43. MULAI APLIKASI */

loadData();
