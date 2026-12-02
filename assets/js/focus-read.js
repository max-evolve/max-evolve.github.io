(function () {
  var root = document.querySelector(".focus-read__column");
  if (!root) return;

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var dot = document.querySelector(".focus-read__dot");
  var nodes = Array.prototype.slice.call(root.children).filter(function (el) {
    return el.tagName === "P" || el.tagName === "FIGURE";
  });
  if (!nodes.length) return;

  var ticking = false;
  var dotFade = 0;
  var fadeStamp = 0;
  var path = dot ? dot.querySelector("path") : null;
  var paragraphs = nodes.filter(function (el) {
    return el.tagName === "P";
  });
  var second = paragraphs[1];
  var last = paragraphs[paragraphs.length - 1];
  var title = root.querySelector(".focus-read__title");
  var photo = root.querySelector(".focus-read__photo");
  var lobes = [
    { stiffness: 700, damping: 14, at: 0, velocity: 0 },
    { stiffness: 520, damping: 12, at: 0, velocity: 0 },
    { stiffness: 420, damping: 11, at: 0, velocity: 0 },
    { stiffness: 300, damping: 9, at: 0, velocity: 0 }
  ];
  var scrollV = 0;
  var lastScrollY = window.scrollY;
  var lastScrollT = 0;
  var shapeRaf = 0;
  var shapeStamp = 0;
  var shapeLock = false;
  var circleD = "";
  var shapeN = 140;
  var circlePts = null;
  var carPts = null;
  var wheelShift = { x: 0, y: 0 };
  var carD = "M0 0L48 0L51 7L42 22L40 26L49 29L56 36L85 33L99 20L116 14L134 15L148 12L178 13L195 33L235 39L246 33L257 33L267 39L278 44L329 58L318 62L333 67L339 58L340 70L339 72L273 70L250 68L240 63L152 64L62 61L46 68L32 69L19 61L15 45L23 30L34 25L0 22Z";
  var carWidth = 224;
  var wheelHome = [
    { x: 36, y: 47, r: 12 },
    { x: 252, y: 50, r: 11 }
  ];
  var helmetHome = { x: 166, y: 28, r: 5 };

  function clearStyles() {
    nodes.forEach(function (el) {
      el.style.opacity = "";
      el.style.filter = "";
      el.classList.remove("is-focus");
    });
  }

  function measure() {
    var line = focusLine();
    var nearest = null;
    var nearestDist = Infinity;
    var measures = [];

    nodes.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      var mid = rect.top + rect.height / 2;
      var dist = Math.abs(mid - line);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = el;
      }
      measures.push({ el: el, dist: dist });
    });

    return { line: line, nearest: nearest, measures: measures };
  }

  function paintFocus(reading) {
    if (motion.matches) {
      clearStyles();
      return;
    }

    reading.measures.forEach(function (item) {
      item.el.style.opacity = "";
      item.el.style.filter = "";
      item.el.classList.toggle("is-focus", item.el === reading.nearest);
    });
  }

  function secondInView() {
    if (!second) return false;
    return second.getBoundingClientRect().top <= focusLine() + viewH() * 0.22;
  }

  var LOOP_RADIUS = 52;
  var END_PACE = 2.15;

  function loopPoint(turn) {
    var angle = -Math.PI / 2 + turn * Math.PI * 2;
    var radius = LOOP_RADIUS * Math.sin(Math.PI * turn);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  }

  var loopArc = (function () {
    var n = 96;
    var acc = [0];
    var prev = loopPoint(0);
    var i;
    for (i = 1; i <= n; i++) {
      var p = loopPoint(i / n);
      acc.push(acc[i - 1] + Math.hypot(p.x - prev.x, p.y - prev.y));
      prev = p;
    }
    return acc;
  })();

  function loopTurn(u) {
    var total = loopArc[loopArc.length - 1];
    var target = Math.min(Math.max(u, 0), 1) * total;
    var lo = 1;
    var hi = loopArc.length - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (loopArc[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    var span = loopArc[lo] - loopArc[lo - 1] || 1;
    return (lo - 1 + (target - loopArc[lo - 1]) / span) / (loopArc.length - 1);
  }

  function viewH() {
    var vv = window.visualViewport;
    return vv ? vv.height : window.innerHeight;
  }

  function focusLine() {
    var vv = window.visualViewport;
    if (!vv) return window.innerHeight * 0.4;
    return vv.offsetTop + vv.height * 0.4;
  }

  function endingTrack(gutterX, loopScale) {
    var centerX = window.innerWidth / 2;
    var span = Math.max(centerX - gutterX, 1);
    var loop = loopArc[loopArc.length - 1] * loopScale;
    var morphDist = span * 0.45;
    var driveDist = span - morphDist;
    var fadeDist = driveDist * 0.65;
    var total = loop + morphDist + driveDist + fadeDist;
    return {
      centerX: centerX,
      parkX: gutterX + morphDist,
      circleEnd: loop / total,
      morphEnd: (loop + morphDist) / total,
      travelEnd: (loop + morphDist + driveDist) / total,
      scroll: total / END_PACE
    };
  }

  function exitT() {
    if (!last) return 0;
    var rect = last.getBoundingClientRect();
    var start = focusLine() - rect.height / 2;
    var traveled = start - rect.top;
    if (traveled <= 0) return 0;
    var view = document.documentElement.clientHeight || window.innerHeight;
    var maxScroll = Math.max(document.documentElement.scrollHeight - view, 0);
    var room = maxScroll - (window.scrollY - traveled);
    if (room <= 1) return 1;
    return Math.min(traveled / room, 1);
  }

  function endingPose(t, gutterX, lineY, loopScale) {
    var track = endingTrack(gutterX, loopScale);

    if (t <= track.circleEnd) {
      var point = loopPoint(loopTurn(t / track.circleEnd));
      return {
        x: gutterX + point.x * loopScale,
        y: lineY + point.y * loopScale,
        morph: 0,
        fade: 0
      };
    }

    if (t <= track.morphEnd) {
      var into = (t - track.circleEnd) / (track.morphEnd - track.circleEnd);
      return {
        x: gutterX + (track.parkX - gutterX) * into,
        y: lineY,
        morph: into,
        fade: 0
      };
    }

    if (t <= track.travelEnd) {
      var drive = (t - track.morphEnd) / (track.travelEnd - track.morphEnd);
      return {
        x: track.parkX + (track.centerX - track.parkX) * drive,
        y: lineY,
        morph: 1,
        fade: 0
      };
    }

    return {
      x: track.centerX,
      y: lineY,
      morph: 1,
      fade: (t - track.travelEnd) / (1 - track.travelEnd)
    };
  }

  function samplePath(d) {
    var svg = path.ownerSVGElement;
    var probe = document.createElementNS(svg.namespaceURI, "path");
    probe.setAttribute("d", d);
    svg.appendChild(probe);
    var len = probe.getTotalLength();
    var pts = [];
    var i;
    for (i = 0; i < shapeN; i++) {
      var p = probe.getPointAtLength(len * i / shapeN);
      pts.push([p.x, p.y]);
    }
    probe.remove();
    return pts;
  }

  function prepareShapes() {
    if (!path) return;
    circleD = path.getAttribute("d");
    circlePts = samplePath(circleD);
    var raw = samplePath(carD);
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    raw.forEach(function (p) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    });
    wheelShift.x = (minX + maxX) / 2;
    wheelShift.y = (minY + maxY) / 2;
    carWidth = Math.max(maxX - minX, 1);
    carPts = raw.map(function (p) {
      return [p[0] - wheelShift.x, p[1] - wheelShift.y];
    });
  }

  function morphPath(amount) {
    if (!circlePts || !carPts) return "";
    var d = "";
    var i;
    for (i = 0; i < shapeN; i++) {
      var x = circlePts[i][0] + (carPts[i][0] - circlePts[i][0]) * amount;
      var y = circlePts[i][1] + (carPts[i][1] - circlePts[i][1]) * amount;
      d += (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
    }
    return d + "Z";
  }

  function placeWheels(amount) {
    if (!dot) return;
    var group = dot.querySelector(".focus-read__wheels");
    if (!group) return;
    group.style.opacity = amount.toFixed(3);
    var shift = "translate(" + (-wheelShift.x).toFixed(2) + " " + (-wheelShift.y).toFixed(2) + ")";
    var cockpit = group.querySelector(".focus-read__cockpit");
    if (cockpit) cockpit.setAttribute("transform", shift);
    var helmet = group.querySelector(".focus-read__helmet");
    if (helmet) {
      helmet.setAttribute("cx", (helmetHome.x - wheelShift.x).toFixed(2));
      helmet.setAttribute("cy", (helmetHome.y - wheelShift.y).toFixed(2));
      helmet.setAttribute("r", helmetHome.r);
    }
    var nodes = dot.querySelectorAll(".focus-read__wheel");
    wheelHome.forEach(function (wheel, index) {
      var node = nodes[index];
      if (!node) return;
      node.setAttribute("transform", "translate(" + (wheel.x - wheelShift.x).toFixed(2) + " " + (wheel.y - wheelShift.y).toFixed(2) + ")");
      var rings = node.querySelectorAll("circle");
      if (rings[0]) rings[0].setAttribute("r", wheel.r);
      if (rings[1]) rings[1].setAttribute("r", (wheel.r * 0.38).toFixed(2));
    });
  }

  function sizeOpening() {
    if (!heading) return;
    var y = 0;
    var el = heading;
    while (el) {
      y += el.offsetTop;
      el = el.offsetParent;
    }
    heading.style.minHeight = Math.max(viewH() - y, 320) + "px";
    heading.style.paddingBottom = y + "px";
  }

  function paintCover() {
    if (!title || !heading) return;
    var cover = Math.min(Math.max(window.scrollY / (viewH() * 0.3), 0), 1);
    title.style.setProperty("--cover", motion.matches ? "0" : cover.toFixed(3));
    heading.classList.remove("is-gone");
  }

  function photoOffset() {
    var y = 0;
    var el = photo;
    while (el) {
      y += el.offsetTop;
      el = el.offsetParent;
    }
    return y;
  }

  function paintGrow() {
    if (!photo) return;
    if (motion.matches) {
      photo.style.setProperty("--grow", "1");
      return;
    }
    var distance = Math.max(photoOffset() - Math.max(24, viewH() * 0.1), 1);
    var grow = Math.min(Math.max(window.scrollY / distance, 0), 1);
    photo.style.setProperty("--grow", grow.toFixed(4));
  }

  function drawDot() {
    if (shapeLock || !path) return;
    var radii = lobes.map(function (lobe) {
      return (7.5 * (1 + lobe.at)).toFixed(2);
    });
    var handle = function (radius) {
      return (0.5523 * Number(radius)).toFixed(2);
    };
    var top = radii[0];
    var right = radii[1];
    var bottom = radii[2];
    var left = radii[3];
    path.setAttribute(
      "d",
      "M0 -" + top +
      "C" + handle(right) + " -" + top + " " + right + " -" + handle(top) + " " + right + " 0" +
      "C" + right + " " + handle(bottom) + " " + handle(right) + " " + bottom + " 0 " + bottom +
      "C-" + handle(left) + " " + bottom + " -" + left + " " + handle(bottom) + " -" + left + " 0" +
      "C-" + left + " -" + handle(top) + " -" + handle(left) + " -" + top + " 0 -" + top + "Z"
    );
  }

  function stepShape(now) {
    var dt = Math.min((now - shapeStamp) / 1000, 1 / 30);
    shapeStamp = now;
    if (now - lastScrollT > 50) scrollV *= Math.pow(0.001, dt);

    var moving = dotFade > 0.35 ? Math.min(Math.max((Math.abs(scrollV) - 0.8) / 2.4, 0), 1) : 0;
    var lead = scrollV > 0 ? [0.28, 0.08] : [0.08, 0.28];
    var targets = [lead[0] * moving, -0.12 * moving, lead[1] * moving, -0.12 * moving];

    lobes.forEach(function (lobe, index) {
      lobe.velocity += (lobe.stiffness * (targets[index] - lobe.at) - lobe.damping * lobe.velocity) * dt;
      lobe.at += lobe.velocity * dt;
    });

    var settled = !moving && lobes.every(function (lobe) {
      return Math.abs(lobe.at) < 0.002 && Math.abs(lobe.velocity) < 0.02;
    });
    if (settled) {
      lobes.forEach(function (lobe) {
        lobe.at = 0;
        lobe.velocity = 0;
      });
    }
    drawDot();
    shapeRaf = settled ? 0 : window.requestAnimationFrame(stepShape);
  }

  function kickShape() {
    if (motion.matches || shapeRaf) return;
    shapeStamp = performance.now();
    shapeRaf = window.requestAnimationFrame(stepShape);
  }

  function sampleVelocity() {
    var now = performance.now();
    var dt = now - lastScrollT;
    if (lastScrollT && dt > 0 && dt < 100) {
      scrollV = scrollV * 0.5 + (window.scrollY - lastScrollY) / dt * 0.5;
    }
    lastScrollY = window.scrollY;
    lastScrollT = now;
    if (Math.abs(scrollV) > 0.8) kickShape();
  }

  function lane() {
    var col = root.getBoundingClientRect();
    var pad = parseFloat(window.getComputedStyle(root).paddingLeft) || 0;
    var text = col.left + pad;
    var outer = col.left - 28;
    if (outer - LOOP_RADIUS >= 8 && outer + LOOP_RADIUS <= text - 12) {
      return { x: outer, scale: 1 };
    }
    var x = Math.max(16, text * 0.42);
    var room = Math.min(x - 8, text - x - 8);
    return { x: x, scale: Math.max(0.34, Math.min(1, room / LOOP_RADIUS)) };
  }

  function placeDot() {
    if (!dot) return;

    var now = performance.now();
    var dt = fadeStamp ? Math.min((now - fadeStamp) / 1000, 0.05) : 0.016;
    fadeStamp = now;

    var spot = lane();
    var x = spot.x;
    var y = focusLine();
    var leaving = exitT();
    var goal = secondInView() ? 1 : 0;
    if (goal === 0 && window.scrollY <= 0) {
      dotFade = 0;
      fadeStamp = now;
    }
    var ease = motion.matches ? 1 : 1 - Math.exp(-dt / 0.55);
    dotFade += (goal - dotFade) * ease;
    if (Math.abs(goal - dotFade) < 0.004) dotFade = goal;

    var point = { x: x, y: y };
    var tail = 0;
    var morph = 0;
    var wasLocked = shapeLock;
    shapeLock = leaving > 0 && !motion.matches;

    if (shapeLock) {
      var pose = endingPose(leaving, x, y, spot.scale);
      point = pose;
      tail = pose.fade;
      morph = pose.morph;
      if (path && circlePts && circleD) {
        if (morph >= 0.999) {
          path.setAttribute("d", carD);
          path.setAttribute("transform", "translate(" + (-wheelShift.x).toFixed(2) + " " + (-wheelShift.y).toFixed(2) + ")");
        } else {
          path.removeAttribute("transform");
          path.setAttribute("d", morph > 0 ? morphPath(morph) : circleD);
        }
      }
      placeWheels(morph);
    } else if (motion.matches) {
      tail = leaving > 0.92 ? 1 : 0;
      placeWheels(0);
    } else {
      if (wasLocked && path && circleD) {
        path.removeAttribute("transform");
        path.setAttribute("d", circleD);
      }
      placeWheels(0);
    }

    var presence = dotFade * (1 - tail);
    var fitted = 0.6 * 224 / carWidth;
    var scale = (0.4 + 0.6 * dotFade) * (1 + morph * 0.15) * (1 - morph * (1 - fitted));
    var blur = tail * 7 + (1 - dotFade) * 4;
    dot.style.transform = "translate3d(" + point.x.toFixed(1) + "px," + point.y.toFixed(1) + "px,0) translate(-50%,-50%) scale(" + scale.toFixed(3) + ")";
    dot.style.opacity = presence.toFixed(3);
    dot.style.filter = motion.matches || blur < 0.2 ? "none" : "blur(" + blur.toFixed(2) + "px)";

    if (!motion.matches && Math.abs(dotFade - goal) > 0.004) {
      window.requestAnimationFrame(function () {
        placeDot();
      });
    }
  }

  function paint() {
    ticking = false;
    var reading = measure();
    paintFocus(reading);
    paintCover();
    paintGrow();
    placeDot();
  }

  function requestPaint() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(paint);
  }

  var heading = root.querySelector(".focus-read__heading");
  if (heading && !motion.matches) {
    window.setTimeout(function () {
      heading.classList.remove("is-intro");
      requestPaint();
    }, 1900);
  } else if (heading) {
    heading.classList.remove("is-intro");
  }

  window.addEventListener("scroll", function () {
    sampleVelocity();
    requestPaint();
  }, { passive: true });
  window.addEventListener("resize", function () {
    sizeOpening();
    requestPaint();
  });

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () {
      sizeOpening();
      requestPaint();
    });
    window.visualViewport.addEventListener("scroll", requestPaint);
  }

  if (typeof motion.addEventListener === "function") {
    motion.addEventListener("change", function () {
      if (motion.matches) clearStyles();
      requestPaint();
    });
  }

  sizeOpening();
  prepareShapes();
  requestPaint();
})();
