/* Vinutha M — portfolio interactions
   - Hero: a minimal 3D "agent network" (Three.js)
   - Cards: pointer-driven 3D tilt + light
   - Scroll reveals and number count-up
*/
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------------- 3D hero ---------------- */
  function initScene() {
    var canvas = document.getElementById("scene");
    if (!canvas || typeof THREE === "undefined") return; // CDN blocked or old browser: text-only hero

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) {
      return; // no WebGL
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    var ACCENT = new THREE.Color(0x8af5d0);
    var BLUE = new THREE.Color(0x4da3ff);
    var group = new THREE.Group();
    scene.add(group);

    /* nodes on a sphere (Fibonacci distribution = even spacing) */
    var N = 150;
    var R = 3.1;
    var pts = [];
    var golden = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2;
      var r = Math.sqrt(1 - y * y);
      var th = golden * i;
      pts.push(new THREE.Vector3(Math.cos(th) * r * R, y * R, Math.sin(th) * r * R));
    }

    var nodeGeo = new THREE.BufferGeometry().setFromPoints(pts);
    var nodeMat = new THREE.PointsMaterial({ color: 0xeceef2, size: 0.055, transparent: true, opacity: 0.9 });
    group.add(new THREE.Points(nodeGeo, nodeMat));

    /* edges between close neighbours */
    var edges = [];
    var linePos = [];
    var maxDist = 1.15;
    for (var a = 0; a < N; a++) {
      for (var b = a + 1; b < N; b++) {
        if (pts[a].distanceTo(pts[b]) < maxDist) {
          edges.push([a, b]);
          linePos.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z);
        }
      }
    }
    var lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
    var lineMat = new THREE.LineBasicMaterial({ color: 0xeceef2, transparent: true, opacity: 0.09 });
    group.add(new THREE.LineSegments(lineGeo, lineMat));

    /* travelling "signals" moving along random edges */
    var S = 22;
    var sig = [];
    for (var s = 0; s < S; s++) {
      sig.push({
        edge: edges[Math.floor(Math.random() * edges.length)],
        offset: Math.random(),
        speed: 0.08 + Math.random() * 0.12,
        flip: Math.random() > 0.5,
      });
    }
    var sigGeo = new THREE.BufferGeometry();
    var sigPos = new Float32Array(S * 3);
    sigGeo.setAttribute("position", new THREE.BufferAttribute(sigPos, 3));
    var sigMat = new THREE.PointsMaterial({ color: ACCENT, size: 0.13, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    group.add(new THREE.Points(sigGeo, sigMat));

    /* inner wireframe core */
    var coreGeo = new THREE.IcosahedronGeometry(1.25, 1);
    var coreMat = new THREE.MeshBasicMaterial({ color: BLUE, wireframe: true, transparent: true, opacity: 0.22 });
    var core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    /* outer orbit ring */
    var ringGeo = new THREE.TorusGeometry(4.6, 0.006, 6, 220);
    var ringMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.25 });
    var ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.6;
    ring.rotation.y = 0.2;
    scene.add(ring);

    /* sizing */
    function resize() {
      var w = canvas.clientWidth;
      var h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      /* keep the sphere framed on narrow screens */
      camera.position.z = w < 760 ? 13 : 10;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener("resize", resize);

    /* pointer parallax */
    var target = { x: 0, y: 0 };
    var current = { x: 0, y: 0 };
    window.addEventListener("pointermove", function (e) {
      target.x = (e.clientX / window.innerWidth - 0.5);
      target.y = (e.clientY / window.innerHeight - 0.5);
    }, { passive: true });

    /* run only while the hero is on screen */
    var visible = true;
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    });
    io.observe(canvas);

    var t0 = performance.now();
    var raf = null;

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      var t = (now - t0) / 1000;

      current.x += (target.x - current.x) * 0.04;
      current.y += (target.y - current.y) * 0.04;

      group.rotation.y = t * 0.08 + current.x * 0.9;
      group.rotation.x = Math.sin(t * 0.15) * 0.12 + current.y * 0.5;
      core.rotation.y = -t * 0.12;
      core.rotation.x = t * 0.05;
      ring.rotation.z = t * 0.05;

      /* move signals */
      for (var k = 0; k < S; k++) {
        var p = sig[k];
        var u = (t * p.speed + p.offset) % 1;
        if (p.flip) u = 1 - u;
        var e = p.edge;
        var A = pts[e[0]];
        var B = pts[e[1]];
        sigPos[k * 3] = A.x + (B.x - A.x) * u;
        sigPos[k * 3 + 1] = A.y + (B.y - A.y) * u;
        sigPos[k * 3 + 2] = A.z + (B.z - A.z) * u;
      }
      sigGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
      canvas.classList.add("ready");
    }

    if (reduceMotion) {
      renderer.render(scene, camera);
      canvas.classList.add("ready");
    } else {
      raf = requestAnimationFrame(frame);
    }
  }

  /* ---------------- 3D tilt + light on cards ---------------- */
  function initTilt() {
    if (reduceMotion || window.matchMedia("(hover: none)").matches) return;
    var MAX = 7; // degrees
    document.querySelectorAll("[data-tilt]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--ry", ((px - 0.5) * MAX * 2).toFixed(2) + "deg");
        el.style.setProperty("--rx", ((0.5 - py) * MAX * 2).toFixed(2) + "deg");
        el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      });
      el.addEventListener("pointerleave", function () {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ---------------- scroll reveals ---------------- */
  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || reduceMotion) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (el, i) {
      // gentle stagger for siblings
      var delay = (i % 4) * 0.08;
      el.style.setProperty("--d", delay + "s");
      io.observe(el);
    });
  }

  /* ---------------- count-up stats ---------------- */
  function initCount() {
    var nums = document.querySelectorAll("[data-count]");
    if (!("IntersectionObserver" in window) || reduceMotion) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        animate(en.target);
      });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { io.observe(el); });

    function animate(el) {
      var end = parseFloat(el.getAttribute("data-count"));
      var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var suffix = el.getAttribute("data-suffix") || "";
      var dur = 1400;
      var start = performance.now();
      function step(now) {
        var p = Math.min((now - start) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (end * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
  }

  /* ---------------- nav: add background once scrolled ---------------- */
  function initNav() {
    var nav = document.querySelector(".nav");
    function onScroll() {
      nav.style.background = window.scrollY > 40
        ? "rgba(7, 8, 10, 0.72)"
        : "";
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function boot() {
    initScene();
    initTilt();
    initReveal();
    initCount();
    initNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
