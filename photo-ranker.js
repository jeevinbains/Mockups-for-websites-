const rankerRoot = document.querySelector("[data-photo-ranker]");

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value) => Math.round(clamp(value));

const rankLabels = ["1st choice", "2nd choice", "3rd choice"];

const metricLabels = {
  exposure: "Exposure",
  lighting: "Lighting",
  sharpness: "Sharpness",
  noise: "Noise",
  symmetry: "Symmetry",
  angle: "Angle",
  composition: "Composition",
};

if (rankerRoot) {
  const input = rankerRoot.querySelector("[data-photo-input]");
  const dropZone = rankerRoot.querySelector("[data-drop-zone]");
  const topCountSelect = rankerRoot.querySelector("[data-top-count]");
  const emptyState = rankerRoot.querySelector("[data-empty-state]");
  const summary = rankerRoot.querySelector("[data-results-summary]");
  const grid = rankerRoot.querySelector("[data-ranked-grid]");
  let rankedPhotos = [];

  const getRequestedCount = () => {
    if (!topCountSelect || topCountSelect.value === "all") {
      return rankedPhotos.length;
    }

    return Number(topCountSelect.value);
  };

  const renderResults = () => {
    if (!grid || !summary || !emptyState) {
      return;
    }

    grid.innerHTML = "";

    if (!rankedPhotos.length) {
      emptyState.hidden = false;
      summary.hidden = true;
      return;
    }

    const requestedCount = getRequestedCount();
    const visiblePhotos = rankedPhotos.slice(0, requestedCount);
    emptyState.hidden = true;
    summary.hidden = false;
    summary.innerHTML = `
      <strong>${visiblePhotos.length === 3 ? "Best 3 listing photos selected" : `${visiblePhotos.length} photos ranked`}</strong>
      <span>Ranked from strongest to weakest using objective photography quality signals.</span>
    `;

    visiblePhotos.forEach((photo, index) => {
      const card = document.createElement("article");
      card.className = `rank-card${index === 0 ? " is-top-choice" : ""}`;
      card.innerHTML = `
        <div class="rank-photo">
          <img src="${photo.previewUrl}" alt="${photo.safeName}" />
          <span class="rank-badge">${rankLabels[index] || `#${index + 1}`}</span>
        </div>
        <div class="rank-content">
          <div class="rank-header">
            <div>
              <h3>${photo.safeName}</h3>
              <p>${photo.summary}</p>
            </div>
            <span class="score-pill">${photo.score}/100</span>
          </div>
          <div class="score-bars">
            ${Object.entries(photo.metrics)
              .map(
                ([key, value]) => `
                  <div class="score-bar">
                    <span>${metricLabels[key]}</span>
                    <div class="bar-track"><div class="bar-fill" style="width:${round(value)}%"></div></div>
                    <span>${round(value)}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
          <div class="rank-notes">
            <div>
              <strong>Why it ranks here</strong>
              <p>${photo.strength}</p>
            </div>
            <div>
              <strong>Watch out for</strong>
              <p>${photo.watchout}</p>
            </div>
          </div>
        </div>
      `;
      grid.append(card);
    });
  };

  const loadImage = (file) =>
    new Promise((resolve, reject) => {
      const previewUrl = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => resolve({ image, previewUrl });
      image.onerror = () => {
        URL.revokeObjectURL(previewUrl);
        reject(new Error(`Could not load image: ${file.name}`));
      };
      image.src = previewUrl;
    });

  const getImageData = (image) => {
    const maxSize = 420;
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    canvas.width = width;
    canvas.height = height;
    context.drawImage(image, 0, 0, width, height);

    return {
      width,
      height,
      data: context.getImageData(0, 0, width, height).data,
    };
  };

  const analyzePhoto = ({ width, height, data }) => {
    const luminance = new Float32Array(width * height);
    const cellSums = Array.from({ length: 9 }, () => 0);
    const cellCounts = Array.from({ length: 9 }, () => 0);
    const thirdSums = Array.from({ length: 9 }, () => 0);
    const thirdCounts = Array.from({ length: 9 }, () => 0);
    let total = 0;
    let shadowPixels = 0;
    let clippedPixels = 0;
    let edgePixels = 0;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        const dataIndex = index * 4;
        const r = data[dataIndex] / 255;
        const g = data[dataIndex + 1] / 255;
        const b = data[dataIndex + 2] / 255;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        luminance[index] = luma;
        total += luma;

        if (luma < 0.08) {
          shadowPixels += 1;
        }
        if (luma > 0.94) {
          clippedPixels += 1;
        }

        const cellX = Math.min(2, Math.floor((x / width) * 3));
        const cellY = Math.min(2, Math.floor((y / height) * 3));
        const cellIndex = cellY * 3 + cellX;
        cellSums[cellIndex] += luma;
        cellCounts[cellIndex] += 1;

        const thirdX = Math.min(2, Math.floor((x / width) * 3));
        const thirdY = Math.min(2, Math.floor((y / height) * 3));
        const thirdIndex = thirdY * 3 + thirdX;
        thirdSums[thirdIndex] += luma;
        thirdCounts[thirdIndex] += 1;
      }
    }

    const pixelCount = width * height;
    const mean = total / pixelCount;
    let variance = 0;
    for (let i = 0; i < luminance.length; i += 1) {
      variance += (luminance[i] - mean) ** 2;
    }
    const contrast = Math.sqrt(variance / pixelCount);

    const cellMeans = cellSums.map((sum, index) => sum / Math.max(1, cellCounts[index]));
    const cellMean = cellMeans.reduce((sum, value) => sum + value, 0) / cellMeans.length;
    const cellStd = Math.sqrt(
      cellMeans.reduce((sum, value) => sum + (value - cellMean) ** 2, 0) / cellMeans.length,
    );

    let laplacianTotal = 0;
    let noiseTotal = 0;
    let verticalEdges = 0;
    let horizontalEdges = 0;
    let diagonalEdges = 0;
    let samples = 0;

    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const index = y * width + x;
        const center = luminance[index];
        const left = luminance[index - 1];
        const right = luminance[index + 1];
        const up = luminance[index - width];
        const down = luminance[index + width];
        const laplacian = Math.abs(4 * center - left - right - up - down);
        const dx = Math.abs(right - left);
        const dy = Math.abs(down - up);
        const gradient = dx + dy;

        laplacianTotal += laplacian;

        if (gradient < 0.08) {
          noiseTotal +=
            Math.abs(center - right) +
            Math.abs(center - left) +
            Math.abs(center - up) +
            Math.abs(center - down);
        }

        if (gradient > 0.12) {
          edgePixels += 1;
          if (dx > dy * 1.4) {
            verticalEdges += 1;
          } else if (dy > dx * 1.4) {
            horizontalEdges += 1;
          } else {
            diagonalEdges += 1;
          }
        }

        samples += 1;
      }
    }

    const laplacianMean = laplacianTotal / Math.max(1, samples);
    const flatNoise = noiseTotal / Math.max(1, samples);
    const edgeRatio = edgePixels / Math.max(1, samples);

    let mirrorDiff = 0;
    let mirrorSamples = 0;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < Math.floor(width / 2); x += 2) {
        const left = luminance[y * width + x];
        const right = luminance[y * width + (width - 1 - x)];
        mirrorDiff += Math.abs(left - right);
        mirrorSamples += 1;
      }
    }

    const symmetryDiff = mirrorDiff / Math.max(1, mirrorSamples);
    const centerBrightness = cellMeans[4];
    const edgeBrightness =
      (cellMeans[0] + cellMeans[1] + cellMeans[2] + cellMeans[3] + cellMeans[5] + cellMeans[6] + cellMeans[7] + cellMeans[8]) /
      8;
    const ruleOfThirdsSpread = thirdSums.map((sum, index) => sum / Math.max(1, thirdCounts[index]));
    const thirdVariance = Math.sqrt(
      ruleOfThirdsSpread.reduce((sum, value) => sum + (value - mean) ** 2, 0) / ruleOfThirdsSpread.length,
    );

    const exposure = 100 - Math.abs(mean - 0.58) * 190 - clippedPixels / pixelCount * 120;
    const lighting = 100 - cellStd * 180 - shadowPixels / pixelCount * 130 - clippedPixels / pixelCount * 110;
    const sharpness = laplacianMean * 640 + edgeRatio * 95;
    const noise = 100 - flatNoise * 560 - clippedPixels / pixelCount * 55;
    const symmetry = 100 - symmetryDiff * 155 - Math.abs(cellMeans[3] - cellMeans[5]) * 95;
    const angle =
      74 +
      (verticalEdges + horizontalEdges) / Math.max(1, edgePixels) * 36 -
      diagonalEdges / Math.max(1, edgePixels) * 38 -
      Math.abs(cellMeans[0] + cellMeans[3] + cellMeans[6] - cellMeans[2] - cellMeans[5] - cellMeans[8]) * 22;
    const composition =
      80 +
      Math.min(10, Math.abs(centerBrightness - edgeBrightness) * 34) -
      Math.abs(contrast - 0.22) * 95 -
      thirdVariance * 45 -
      (shadowPixels + clippedPixels) / pixelCount * 55;

    const metrics = {
      exposure: round(exposure),
      lighting: round(lighting),
      sharpness: round(sharpness),
      noise: round(noise),
      symmetry: round(symmetry),
      angle: round(angle),
      composition: round(composition),
    };

    const score = round(
      metrics.exposure * 0.18 +
        metrics.lighting * 0.16 +
        metrics.sharpness * 0.16 +
        metrics.noise * 0.12 +
        metrics.symmetry * 0.13 +
        metrics.angle * 0.12 +
        metrics.composition * 0.13,
    );

    return { metrics, score };
  };

  const explainPhoto = (metrics, score) => {
    const sorted = Object.entries(metrics).sort((a, b) => b[1] - a[1]);
    const weakest = [...sorted].reverse();
    const strengths = sorted.slice(0, 2).map(([key]) => metricLabels[key].toLowerCase());
    const concerns = weakest.slice(0, 2).map(([key]) => metricLabels[key].toLowerCase());

    return {
      summary:
        score >= 82
          ? "Strong listing candidate with balanced technical quality."
          : score >= 68
            ? "Usable listing photo with a few technical tradeoffs."
            : "Lower-priority photo that may need editing or replacement.",
      strength: `Best signals are ${strengths.join(" and ")}, which support a cleaner first impression.`,
      watchout: `Review ${concerns.join(" and ")} before using this as a primary listing photo.`,
    };
  };

  const escapeHtml = (value) =>
    value.replace(/[&<>"']/g, (character) => {
      const map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };
      return map[character];
    });

  const processFiles = async (files) => {
    const imageFiles = [...files].filter((file) => file.type.startsWith("image/"));

    if (!imageFiles.length) {
      return;
    }

    if (summary) {
      summary.hidden = false;
      summary.innerHTML = "<strong>Analyzing photos...</strong><span>Checking objective quality signals.</span>";
    }
    if (emptyState) {
      emptyState.hidden = true;
    }
    if (grid) {
      grid.innerHTML = "";
    }

    const analyzed = await Promise.all(
      imageFiles.map(async (file) => {
        const { image, previewUrl } = await loadImage(file);
        const analysis = analyzePhoto(getImageData(image));
        const explanation = explainPhoto(analysis.metrics, analysis.score);

        return {
          safeName: escapeHtml(file.name),
          previewUrl,
          score: analysis.score,
          metrics: analysis.metrics,
          ...explanation,
        };
      }),
    );

    rankedPhotos = analyzed.sort((a, b) => b.score - a.score);
    renderResults();
  };

  input?.addEventListener("change", (event) => {
    processFiles(event.target.files || []);
  });

  topCountSelect?.addEventListener("change", renderResults);

  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone?.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropZone?.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("is-dragging");
    });
  });

  dropZone?.addEventListener("drop", (event) => {
    processFiles(event.dataTransfer?.files || []);
  });
}
