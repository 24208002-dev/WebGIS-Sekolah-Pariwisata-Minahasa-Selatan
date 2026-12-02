
// ============================================
// WEBGIS MINAHASA SELATAN
// JAVASCRIPT UTAMA
// ============================================


// ============================================
// 1. INISIALISASI PETA
// ============================================

const map = L.map("map").setView(
    [1.18, 124.55],
    10
);

const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);


// ============================================
// 2. VARIABEL GLOBAL
// ============================================

let features = [];
let filtered = [];

let selectedFeature = null;

let bufferLayer = null;
let distanceLine = null;

let bufferMode = false;

let charts = {};

let themeMode = "total";

let districtStats = {};

let originalBounds = null;


// ============================================
// 3. MARKER CLUSTER
// ============================================

const cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    disableClusteringAtZoom: 15,
    maxClusterRadius: 50
});

map.addLayer(cluster);


// ============================================
// 4. LAYER BATAS ADMINISTRASI
// ============================================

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


// ============================================
// 5. LAYER PETA TEMATIK
// ============================================

const districtLayer = L.geoJSON(null, {
    style: districtStyle,

    onEachFeature: function(feature, layer) {

        const name = districtName(feature.properties);

        layer.bindPopup(`
            <b>Kecamatan ${escapeHTML(name)}</b>
            <hr>
            Total objek:
            ${districtStats[normalizeDistrict(name)]?.total || 0}
            <br>
            Pendidikan:
            ${districtStats[normalizeDistrict(name)]?.Pendidikan || 0}
            <br>
            Pariwisata:
            ${districtStats[normalizeDistrict(name)]?.Pariwisata || 0}
        `);

    }
});


// ============================================
// 6. LAYER CONTROL
// ============================================

const overlays = {

    "Marker Sekolah dan Pariwisata": cluster,

    "Batas Kabupaten": boundaryKab,

    "Batas Kecamatan": boundaryKec,

    "Peta Tematik Kecamatan": districtLayer

};

L.control.layers(
    {
        "OpenStreetMap": osm
    },
    overlays,
    {
        collapsed: true
    }
).addTo(map);


// ============================================
// 7. FUNGSI PEMBANTU
// ============================================

function $(id) {
    return document.getElementById(id);
}


function escapeHTML(value) {

    return String(value ?? "-").replace(
        /[&<>"']/g,
        function(character) {

            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];

        }
    );

}


// Membaca atribut berdasarkan beberapa kemungkinan nama field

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


// ============================================
// 8. MEMBACA KATEGORI
// ============================================

function getCategory(feature) {

    const value = String(
        getProperty(feature.properties, [
            "Kategori",
            "KATEGORI"
        ])
    ).trim().toLowerCase();

    if (
        value === "pendidikan" ||
        value === "sekolah"
    ) {
        return "Pendidikan";
    }

    if (
        value === "pariwisata" ||
        value === "wisata"
    ) {
        return "Pariwisata";
    }

    return "";

}


// ============================================
// 9. MEMBACA NAMA OBJEK
// ============================================

function getObjectName(feature) {

    return getProperty(feature.properties, [
        "Nama",
        "NAMA",
        "NAMA_OBJ",
        "NAMOBJ"
    ]) || "Tanpa Nama";

}


// ============================================
// 10. MEMBACA KECAMATAN
// ============================================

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

    // Mencari pola "Kec. Nama Kecamatan"

    const match = raw.match(/kec\.?\s*([^,]+)/i);

    if (match) {

        return match[1].trim();

    }

    // Jika lokasi memiliki format Desa, Kecamatan

    if (raw.includes(",")) {

        const parts = raw.split(",");

        return parts[parts.length - 1].trim();

    }

    return raw;

}


function districtName(properties) {

    return getProperty(properties, [
        "WADMKC",
        "NAMOBJ",
        "name"
    ]) || "Tidak Diketahui";

}


// ============================================
// 11. MEMBACA KOORDINAT
// ============================================

function getCoordinates(feature) {

    if (!feature.geometry) return null;

    if (feature.geometry.type !== "Point") {
        return null;
    }

    const coordinates = feature.geometry.coordinates;

    if (!coordinates || coordinates.length < 2) {
        return null;
    }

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


// ============================================
// 12. SIMBOL MARKER
// ============================================

function markerIcon(category) {

    const className =
        category === "Pendidikan"
        ? "marker-pendidikan"
        : "marker-pariwisata";

    return L.divIcon({

        className: "",

        html: `
            <div class="custom-marker ${className}"></div>
        `,

        iconSize: [17, 17],

        iconAnchor: [8, 8]

    });

}


// ============================================
// 13. STATISTIK KECAMATAN
// ============================================

function buildDistrictStats() {

    districtStats = {};

    features.forEach(function(feature) {

        const district = districtFrom(feature);

        if (!district) return;

        const key = normalizeDistrict(district);

        if (!districtStats[key]) {

            districtStats[key] = {
                name: district,
                total: 0,
                Pendidikan: 0,
                Pariwisata: 0
            };

        }

        const category = getCategory(feature);

        districtStats[key].total++;

        districtStats[key][category]++;

    });

}


// ============================================
// 14. WARNA PETA TEMATIK
// ============================================

function districtStyle(feature) {

    const name = districtName(feature.properties);

    const key = normalizeDistrict(name);

    const stats = districtStats[key];

    const value = stats
        ? stats[themeMode]
        : 0;

    const values = Object.values(districtStats).map(
        item => item[themeMode]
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

        fillColor: fillColor,

        fillOpacity: value > 0
            ? 0.7
            : 0.08

    };

}


// ============================================
// 15. MEMBUAT MARKER DAN POPUP
// ============================================

function createMarker(feature) {

    const properties = feature.properties || {};

    const category = getCategory(feature);

    const coordinates = getCoordinates(feature);

    if (!coordinates || !category) {
        return null;
    }

    const name = getObjectName(feature);

    const address = getProperty(properties, [
        "Alamat",
        "ALAMAT"
    ]);

    const location = getProperty(properties, [
        "Desa_Kecam",
        "DESA_KEL",
        "Desa",
        "Kelurahan"
    ]);

    const district = districtFrom(feature);

    const marker = L.marker(
        coordinates,
        {
            icon: markerIcon(category)
        }
    );

    marker.featureData = feature;

    marker.bindTooltip(
        escapeHTML(name),
        {
            permanent: true,
            direction: "right",
            offset: [7, 0],

            className:
                category === "Pendidikan"
                ? "object-label label-pendidikan"
                : "object-label label-pariwisata"
        }
    );

    marker.bindPopup(`

        <div>

            <h3>${escapeHTML(name)}</h3>

            <hr>

            <b>Kategori:</b>
            ${escapeHTML(category)}

            <br>

            <b>Subkategori:</b>
            ${escapeHTML(
                getProperty(properties, [
                    "SUB_KAT",
                    "Subkategori",
                    "Sub_Kat"
                ])
            )}

            <br>

            <b>Alamat:</b>
            ${escapeHTML(address)}

            <br>

            <b>Desa/Kelurahan:</b>
            ${escapeHTML(location)}

            <br>

            <b>Kecamatan:</b>
            ${escapeHTML(district)}

            <br>

            <b>Kabupaten:</b>
            ${escapeHTML(
                getProperty(properties, [
                    "Kabupaten",
                    "WADMKK"
                ]) || "Minahasa Selatan"
            )}

            <br>

            <b>Latitude:</b>
            ${coordinates[0].toFixed(6)}

            <br>

            <b>Longitude:</b>
            ${coordinates[1].toFixed(6)}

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


// ============================================
// 16. FILTER DATA
// ============================================

function applyFilters() {

    const keyword = $("searchInput")
        .value
        .trim()
        .toLowerCase();

    const selectedCategory =
        $("categoryFilter").value;

    const selectedDistrict =
        $("districtFilter").value;

    const selectedSub =
        $("subFilter").value;

    filtered = features.filter(function(feature) {

        const properties = feature.properties || {};

        const name = getObjectName(feature).toLowerCase();

        const category = getCategory(feature);

        const district = districtFrom(feature);

        const subcategory = String(
            getProperty(properties, [
                "SUB_KAT",
                "Subkategori",
                "Sub_Kat"
            ])
        );

        const address = String(
            getProperty(properties, [
                "Alamat",
                "Desa_Kecam"
            ])
        ).toLowerCase();

        const matchKeyword =
            !keyword ||
            name.includes(keyword) ||
            address.includes(keyword);

        const matchCategory =
            selectedCategory === "Semua" ||
            category === selectedCategory;

        const matchDistrict =
            selectedDistrict === "Semua" ||
            normalizeDistrict(district) === selectedDistrict;

        const matchSub =
            selectedSub === "Semua" ||
            subcategory === selectedSub;

        return (
            matchKeyword &&
            matchCategory &&
            matchDistrict &&
            matchSub
        );

    });

    renderMarkers();

    renderTable();

    $("mapInfo").textContent =
        `Menampilkan ${filtered.length} dari ${features.length} objek.`;

}


// ============================================
// 17. MENAMPILKAN MARKER
// ============================================

function renderMarkers() {

    cluster.clearLayers();

    filtered.forEach(function(feature) {

        const marker = createMarker(feature);

        if (marker) {

            cluster.addLayer(marker);

        }

    });

}


// ============================================
// 18. TABEL OBJEK
// ============================================

function renderTable() {

    const body = $("objectTable");

    $("tableInfo").textContent =
        `${filtered.length} objek sesuai filter`;

    if (filtered.length === 0) {

        body.innerHTML = `
            <tr>
                <td colspan="5">
                    Tidak ada data yang cocok.
                </td>
            </tr>
        `;

        return;

    }

    body.innerHTML = filtered
        .slice(0, 250)
        .map(function(feature, index) {

            const category = getCategory(feature);

            return `

                <tr>

                    <td>
                        <b>
                            ${escapeHTML(getObjectName(feature))}
                        </b>
                    </td>

                    <td>
                        <span class="tag ${category.toLowerCase()}">
                            ${category}
                        </span>
                    </td>

                    <td>
                        ${escapeHTML(
                            getProperty(feature.properties, [
                                "Desa_Kecam",
                                "Alamat"
                            ])
                        )}
                    </td>

                    <td>
                        ${escapeHTML(districtFrom(feature))}
                    </td>

                    <td>
                        <button
                            class="table-action"
                            data-index="${index}">
                            Lihat
                        </button>
                    </td>

                </tr>

            `;

        }).join("");

    body.querySelectorAll(
        "button[data-index]"
    ).forEach(function(button) {

        button.addEventListener("click", function() {

            const index = Number(button.dataset.index);

            const feature = filtered[index];

            const coordinates = getCoordinates(feature);

            if (!coordinates) return;

            map.setView(coordinates, 16);

            cluster.eachLayer(function(marker) {

                if (marker.featureData === feature) {

                    marker.openPopup();

                }

            });

        });

    });

}


// ============================================
// 19. MENGISI PILIHAN FILTER
// ============================================

function fillFilters() {

    const districts = [
        ...new Map(
            features
                .map(f => [normalizeDistrict(districtFrom(f)), districtFrom(f)])
                .filter(([key, value]) => key && value)
        ).values()
    ].sort();

    districts.forEach(function(district) {

        $("districtFilter").add(
            new Option(
                district,
                normalizeDistrict(district)
            )
        );

    });


    const subcategories = [
        ...new Set(
            features
                .map(f => getProperty(f.properties, [
                    "SUB_KAT",
                    "Subkategori",
                    "Sub_Kat"
                ]))
                .filter(Boolean)
        )
    ].sort();

    subcategories.forEach(function(sub) {

        $("subFilter").add(
            new Option(sub, sub)
        );

    });

}


// ============================================
// 20. DASHBOARD STATISTIK
// ============================================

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


// ============================================
// 21. GRAFIK STATISTIK
// ============================================

function updateCharts() {

    if (!window.Chart) return;

    Object.values(charts).forEach(function(chart) {

        chart.destroy();

    });


    const education = features.filter(
        f => getCategory(f) === "Pendidikan"
    ).length;

    const tourism = features.filter(
        f => getCategory(f) === "Pariwisata"
    ).length;


    charts.category = new Chart(
        $("categoryChart"),
        {
            type: "doughnut",

            data: {

                labels: [
                    "Pendidikan",
                    "Pariwisata"
                ],

                datasets: [{
                    data: [
                        education,
                        tourism
                    ],

                    backgroundColor: [
                        "#2874c8",
                        "#ed8732"
                    ],

                    borderWidth: 0
                }]

            },

            options: {

                responsive: true,

                maintainAspectRatio: false,

                plugins: {

                    legend: {
                        position: "bottom"
                    }

                }

            }

        }
    );


    const topDistricts = Object.values(districtStats)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);


    charts.district = new Chart(
        $("districtChart"),
        {
            type: "bar",

            data: {

                labels: topDistricts.map(
                    item => item.name
                ),

                datasets: [{

                    label: "Jumlah Objek",

                    data: topDistricts.map(
                        item => item.total
                    ),

                    backgroundColor: "#39866c",

                    borderRadius: 5

                }]

            },

            options: {

                indexAxis: "y",

                responsive: true,

                maintainAspectRatio: false,

                plugins: {

                    legend: {
                        display: false
                    }

                },

                scales: {

                    x: {
                        beginAtZero: true,

                        ticks: {
                            precision: 0
                        }
                    }

                }

            }

        }
    );

}


// ============================================
// 22. PETA TEMATIK KECAMATAN
// ============================================

function updateThematicMap() {

    themeMode = $("themeSelect").value;

    districtLayer.setStyle(districtStyle);

    $("themeLegend").textContent =
        themeMode === "total"
        ? "Warna menunjukkan jumlah seluruh objek."
        : `Warna menunjukkan jumlah objek ${themeMode}.`;

}


// ============================================
// 23. ANALISIS BUFFER
// ============================================

function createBuffer(feature) {

    if (!window.turf) {

        alert("Turf.js belum berhasil dimuat.");

        return;

    }

    const coordinates = getCoordinates(feature);

    if (!coordinates) return;

    const radius = Math.max(
        100,
        Math.min(
            50000,
            Number($("bufferRadius").value) || 1000
        )
    );

    if (bufferLayer) {

        map.removeLayer(bufferLayer);

    }

    const point = turf.point([
        coordinates[1],
        coordinates[0]
    ]);

    const circle = turf.buffer(
        point,
        radius / 1000,
        {
            units: "kilometers",
            steps: 64
        }
    );

    bufferLayer = L.geoJSON(
        circle,
        {
            style: {
                color: "#176b55",
                weight: 2,
                fillColor: "#55b99a",
                fillOpacity: 0.2
            }
        }
    ).addTo(map);


    const inside = features.filter(function(item) {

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


// ============================================
// 24. PILIHAN OBJEK UNTUK ANALISIS JARAK
// ============================================

function updateDistanceOptions() {

    const select = $("distanceSelect");

    select.innerHTML = `
        <option value="">
            Pilih objek tujuan
        </option>
    `;

    features.forEach(function(feature, index) {

        if (feature === selectedFeature) return;

        const name = getObjectName(feature);

        select.add(
            new Option(
                `${name} (${getCategory(feature)})`,
                index
            )
        );

    });

}


// ============================================
// 25. ANALISIS JARAK
// ============================================

function calculateDistance() {

    if (!selectedFeature) {

        $("distanceResult").textContent =
            "Pilih marker asal terlebih dahulu.";

        return;

    }

    const selectedIndex = $("distanceSelect").value;

    if (selectedIndex === "") {

        return;

    }

    if (!window.turf) {

        $("distanceResult").textContent =
            "Turf.js belum tersedia.";

        return;

    }

    const target = features[Number(selectedIndex)];

    const originCoordinates =
        getCoordinates(selectedFeature);

    const targetCoordinates =
        getCoordinates(target);

    if (!originCoordinates || !targetCoordinates) {
        return;
    }

    const distance = turf.distance(

        turf.point([
            originCoordinates[1],
            originCoordinates[0]
        ]),

        turf.point([
            targetCoordinates[1],
            targetCoordinates[0]
        ]),

        {
            units: "kilometers"
        }

    );

    if (distanceLine) {

        map.removeLayer(distanceLine);

    }

    distanceLine = L.polyline(
        [
            originCoordinates,
            targetCoordinates
        ],
        {
            color: "#9b59b6",
            weight: 3,
            dashArray: "7 7"
        }
    ).addTo(map);

    $("distanceResult").textContent =
        `Jarak garis lurus: ${distance.toFixed(3)} km atau ${(distance * 1000).toFixed(0)} meter.`;

    map.fitBounds(
        distanceLine.getBounds(),
        {
            padding: [35, 35]
        }
    );

}


// ============================================
// 26. MEMBERSIHKAN ANALISIS
// ============================================

function clearAnalysis() {

    if (bufferLayer) {

        map.removeLayer(bufferLayer);

        bufferLayer = null;

    }

    if (distanceLine) {

        map.removeLayer(distanceLine);

        distanceLine = null;

    }

    $("analysisHint").textContent =
        "Analisis telah dibersihkan.";

    $("distanceResult").textContent =
        "Pilih lokasi asal dan tujuan untuk menghitung jarak.";

}


// ============================================
// 27. EXPORT DATA CSV
// ============================================

function downloadFile(filename, content, type) {

    const blob = new Blob(
        [content],
        {
            type: type
        }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

}


function convertCSV(rows) {

    return rows.map(function(row) {

        return row.map(function(value) {

            return `"${String(value ?? "").replace(/"/g, '""')}"`;

        }).join(",");

    }).join("\n");

}


function exportCSV() {

    const rows = [

        [
            "Nama Objek",
            "Kategori",
            "Subkategori",
            "Alamat",
            "Desa/Kelurahan",
            "Kecamatan",
            "Latitude",
            "Longitude"
        ]

    ];

    filtered.forEach(function(feature) {

        const p = feature.properties || {};

        const coordinates = getCoordinates(feature);

        rows.push([

            getObjectName(feature),

            getCategory(feature),

            getProperty(p, [
                "SUB_KAT",
                "Subkategori",
                "Sub_Kat"
            ]),

            getProperty(p, [
                "Alamat"
            ]),

            getProperty(p, [
                "DESA_KEL",
                "Desa_Kel",
                "Desa_Kecam"
            ]),

            districtFrom(feature),

            coordinates?.[0],

            coordinates?.[1]

        ]);

    });

    downloadFile(
        "Laporan_WebGIS_Minahasa_Selatan.csv",
        "\ufeff" + convertCSV(rows),
        "text/csv;charset=utf-8"
    );

}


// ============================================
// 28. EXPORT STATISTIK KECAMATAN
// ============================================

function exportStatistics() {

    const rows = [

        [
            "Kecamatan",
            "Total Objek",
            "Pendidikan",
            "Pariwisata"
        ]

    ];

    Object.values(districtStats)
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach(function(item) {

            rows.push([

                item.name,

                item.total,

                item.Pendidikan,

                item.Pariwisata

            ]);

        });

    downloadFile(
        "Statistik_Kecamatan.csv",
        "\ufeff" + convertCSV(rows),
        "text/csv;charset=utf-8"
    );

}


// ============================================
// 29. EXPORT GEOJSON
// ============================================

function exportGeoJSON() {

    const geojson = {

        type: "FeatureCollection",

        features: filtered

    };

    downloadFile(
        "Data_WebGIS_Terfilter.geojson",
        JSON.stringify(geojson, null, 2),
        "application/geo+json"
    );

}


// ============================================
// 30. MEMUAT DATA GEOJSON
// ============================================

async function loadData() {

    try {

        $("mapInfo").textContent =
            "Sedang memuat GeoJSON...";

        const files = await Promise.all([

            fetch("data/sekolah_pariwisata.geojson"),

            fetch("data/Batas_Kabupaten.geojson"),

            fetch("data/batas_kecamatan.geojson")

        ]);


        files.forEach(function(response) {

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

            files.map(response => response.json())

        );


        // Memeriksa struktur GeoJSON

        if (
            pointData.type !== "FeatureCollection" ||
            !Array.isArray(pointData.features)
        ) {

            throw new Error(
                "Struktur GeoJSON objek tidak valid."
            );

        }


        // Mengambil data kategori valid dan geometri titik

        features = pointData.features.filter(function(feature) {

            return (
                getCategory(feature) !== "" &&
                getCoordinates(feature) !== null
            );

        });


        // Menghitung statistik

        buildDistrictStats();

        fillFilters();

        updateStatistics();

        updateCharts();


        // Menambahkan batas administrasi

        boundaryKab.addData(kabupatenData);

        boundaryKec.addData(kecamatanData);

        districtLayer.addData(kecamatanData);


        // Menampilkan marker

        filtered = [...features];

        applyFilters();


        // Menentukan batas peta awal

        const kabBounds = boundaryKab.getBounds();

        if (kabBounds.isValid()) {

            originalBounds = kabBounds;

            map.fitBounds(kabBounds);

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

        console.log("Total objek:", features.length);

        console.log("Statistik kecamatan:", districtStats);


    } catch (error) {

        console.error(
            "Terjadi kesalahan:",
            error
        );

        $("mapInfo").textContent =
            "Gagal memuat GeoJSON. Periksa folder data dan jalankan melalui Live Server.";

    }

}


// ============================================
// 31. EVENT FILTER
// ============================================

$("searchInput").addEventListener(
    "input",
    applyFilters
);

$("categoryFilter").addEventListener(
    "change",
    applyFilters
);

$("districtFilter").addEventListener(
    "change",
    applyFilters
);

$("subFilter").addEventListener(
    "change",
    applyFilters
);


// ============================================
// 32. RESET FILTER
// ============================================

$("resetBtn").addEventListener(
    "click",
    function() {

        $("searchInput").value = "";

        $("categoryFilter").value = "Semua";

        $("districtFilter").value = "Semua";

        $("subFilter").value = "Semua";

        applyFilters();

    }
);


// ============================================
// 33. EVENT PETA TEMATIK
// ============================================

$("themeSelect").addEventListener(
    "change",
    updateThematicMap
);


// ============================================
// 34. TAMPILAN AWAL PETA
// ============================================

$("homeBtn").addEventListener(
    "click",
    function() {

        if (originalBounds && originalBounds.isValid()) {

            map.fitBounds(originalBounds);

        }

    }
);


// ============================================
// 35. MODE BUFFER
// ============================================

$("bufferBtn").addEventListener(
    "click",
    function() {

        bufferMode = !bufferMode;

        if (bufferMode) {

            $("bufferBtn").textContent =
                "Mode Buffer Aktif";

            $("analysisHint").textContent =
                "Sekarang klik marker untuk membuat buffer.";

        } else {

            $("bufferBtn").textContent =
                "Aktifkan Analisis Buffer";

            $("analysisHint").textContent =
                "Mode buffer dinonaktifkan.";

        }

    }
);


// ============================================
// 36. EVENT ANALISIS JARAK
// ============================================

$("distanceSelect").addEventListener(
    "change",
    calculateDistance
);


// ============================================
// 37. HAPUS ANALISIS
// ============================================

$("clearAnalysisBtn").addEventListener(
    "click",
    clearAnalysis
);


// ============================================
// 38. EXPORT
// ============================================

$("exportCsvBtn").addEventListener(
    "click",
    exportCSV
);

$("exportStatsBtn").addEventListener(
    "click",
    exportStatistics
);

$("exportGeoBtn").addEventListener(
    "click",
    exportGeoJSON
);


// ============================================
// 39. CETAK LAPORAN
// ============================================

$("printBtn").addEventListener(
    "click",
    function() {

        window.print();

    }
);


// ============================================
// 40. MULAI APLIKASI
// ============================================

loadData();
