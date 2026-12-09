
var canvas;
var gl;

var pointsArray = [];
var linesArray = [];
var queryLines = [];

var normalPoints = [];
var foundPoints = [];

var root;
var vBuffer;

var modelViewMatrix;
var projectionMatrix;

var modelViewMatrixLoc;
var projectionMatrixLoc;
var colorLoc;

var radius = 5.0;
var theta = 0.7;
var phi = 0.4;

var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);

var showOctree = true;

// 점 객체 생성
function generatePoints(count, distribution) {
    pointsArray = [];

    for (var i = 0; i < count; i++) {
        var x, y, z;

        if (distribution === "uniform") {
            x = Math.random() * 2 - 1;
            y = Math.random() * 2 - 1;
            z = Math.random() * 2 - 1;
        } else {
            x = Math.random() * 0.6 + 0.2;
            y = Math.random() * 0.6 + 0.2;
            z = Math.random() * 0.6 + 0.2;
        }

        pointsArray.push(vec4(x, y, z, 1.0));
    }
}

// 지정된 공간의 경계 생성
function makeCube(min, max, array) {
    var vertices = [
        vec4(min[0], min[1], max[2], 1),
        vec4(min[0], max[1], max[2], 1),
        vec4(max[0], max[1], max[2], 1),
        vec4(max[0], min[1], max[2], 1),
        vec4(min[0], min[1], min[2], 1),
        vec4(min[0], max[1], min[2], 1),
        vec4(max[0], max[1], min[2], 1),
        vec4(max[0], min[1], min[2], 1)
    ];

    var indices = [
        0, 1, 1, 2, 2, 3, 3, 0,
        4, 5, 5, 6, 6, 7, 7, 4,
        0, 4, 1, 5, 2, 6, 3, 7
    ];

    for (var i = 0; i < indices.length; i++) {
        array.push(vertices[indices[i]]);
    }
}

// Octree 공간 분할 시각화
function makeOctreeLines(node) {
    if (node.children.length === 0) {
        makeCube(node.min, node.max, linesArray);
        return;
    }

    for (var i = 0; i < node.children.length; i++) {
        makeOctreeLines(node.children[i]);
    }
}

// 객체 재생성
function updateScene() {
    var count = Number(
        document.getElementById("pointCount").value
    );

    var distribution =
        document.getElementById("distribution").value;

    generatePoints(count, distribution);

    document.getElementById("countValue").textContent
        = count;

    rebuildOctree();
}

// 기존 점을 유지하면서 Octree 재구성
function rebuildOctree() {
    maxPoints = Number(
        document.getElementById("capacity").value
    );

    maxDepth = Number(
        document.getElementById("depth").value
    );

    document.getElementById("capacityValue").textContent
        = maxPoints;

    root = buildOctree(
        [-1, -1, -1],
        [1, 1, 1],
        pointsArray,
        0
    );

    linesArray = [];

    makeCube(root.min, root.max, linesArray);
    makeOctreeLines(root);

    document.getElementById("totalPoints").textContent
        = pointsArray.length;

    document.getElementById("leafCount").textContent
        = (linesArray.length - 24) / 24;

    updateSearch();
}

// 슬라이더 값 읽기
function readValue(id) {
    var value = Number(
        document.getElementById(id).value
    );

    document.getElementById(id + "Value").textContent
        = value.toFixed(1);

    return value;
}

// 탐색 영역 및 결과 갱신
function updateSearch() {

    var x = readValue("queryX");
    var y = readValue("queryY");
    var z = readValue("queryZ");

    var w = readValue("queryW");
    var h = readValue("queryH");
    var d = readValue("queryD");

    // 탐색 영역의 최소 및 최대 좌표
    var min = [
        x - w / 2,
        y - h / 2,
        z - d / 2
    ];

    var max = [
        x + w / 2,
        y + h / 2,
        z + d / 2
    ];

    // 일반 탐색
    var brute = bruteForceSearch(
        pointsArray, min, max
    );

    // Octree 탐색
    var tree = {
        points: [],
        checked: 0,
        visited: 0
    };

    octreeSearch(root, min, max, tree);

    // 일반 객체와 검색된 객체 분리
    foundPoints = tree.points;
    normalPoints = [];

    for (var i = 0; i < pointsArray.length; i++) {
        if (foundPoints.indexOf(pointsArray[i]) === -1) {
            normalPoints.push(pointsArray[i]);
        }
    }

    // 탐색 영역 경계 생성
    queryLines = [];
    makeCube(min, max, queryLines);

    // 탐색 결과 표시
    document.getElementById("bruteFound").textContent
        = brute.points.length;

    document.getElementById("treeFound").textContent
        = tree.points.length;

    document.getElementById("bruteChecked").textContent
        = brute.checked;

    document.getElementById("treeChecked").textContent
        = tree.checked;

    document.getElementById("visitedNodes").textContent
        = tree.visited;

    // 검색 결과 일치 여부 확인
    var match = sameResults(brute.points, tree.points);

    document.getElementById("matchResult").textContent
        = match ? "두 탐색 결과 일치"
                : "두 탐색 결과 불일치";

    document.getElementById("matchResult").style.color
        = match ? "#8ed8ac" : "#ff9696";

    // 탐색 조건 변경 시 기존 측정 결과 초기화
    document.getElementById("bruteTime").textContent
        = "-";

    document.getElementById("treeTime").textContent
        = "-";

    // 성능 측정 버튼
    document.getElementById("measureButton").onclick
        = function() {
            measureTime(min, max);
        };

    // 정점 데이터 갱신
    var vertices = linesArray.concat(
        queryLines, normalPoints, foundPoints
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);

    gl.bufferData(
        gl.ARRAY_BUFFER,
        flatten(vertices),
        gl.STATIC_DRAW
    );

    render();
}

window.onload = function init() {

    canvas = document.getElementById("gl-canvas");

    gl = WebGLUtils.setupWebGL(canvas);

    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.07, 0.10, 0.15, 1.0);

    gl.enable(gl.DEPTH_TEST);

    var program = initShaders(
        gl, "vertex-shader", "fragment-shader"
    );

    if (program === -1) return;

    gl.useProgram(program);

    vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);

    var vPosition = gl.getAttribLocation(
        program, "vPosition"
    );

    gl.vertexAttribPointer(
        vPosition, 4, gl.FLOAT, false, 0, 0
    );

    gl.enableVertexAttribArray(vPosition);

    modelViewMatrixLoc = gl.getUniformLocation(
        program, "modelViewMatrix"
    );

    projectionMatrixLoc = gl.getUniformLocation(
        program, "projectionMatrix"
    );

    colorLoc = gl.getUniformLocation(
        program, "uColor"
    );

    // 객체 개수 변경
    document.getElementById("pointCount").oninput
        = function() {
            document.getElementById("countValue")
                .textContent = this.value;
        };

    document.getElementById("pointCount").onchange
        = updateScene;

    // 객체 분포 변경
    document.getElementById("distribution").onchange
        = updateScene;

    // 객체 재생성
    document.getElementById("generateButton").onclick
        = updateScene;

    // Octree 분할선 표시 및 숨김
    document.getElementById("showOctree").onchange
        = function() {
            showOctree = this.checked;
            render();
        };

    // 분할 기준 및 최대 깊이 변경
    document.getElementById("capacity").oninput
        = rebuildOctree;

    document.getElementById("depth").onchange
        = rebuildOctree;

    // 탐색 영역 변경
    var ids = [
        "queryX", "queryY", "queryZ",
        "queryW", "queryH", "queryD"
    ];

    for (var i = 0; i < ids.length; i++) {
        document.getElementById(ids[i]).oninput
            = updateSearch;
    }

    // 마우스 회전
    var dragging = false;
    var lastX, lastY;

    canvas.onmousedown = function(event) {
        dragging = true;
        lastX = event.clientX;
        lastY = event.clientY;
    };

    window.onmouseup = function() {
        dragging = false;
    };

    window.onmousemove = function(event) {
        if (!dragging) return;

        theta += (lastX - event.clientX) * 0.01;
        phi += (event.clientY - lastY) * 0.01;

        phi = Math.max(-1.5, Math.min(1.5, phi));

        lastX = event.clientX;
        lastY = event.clientY;

        render();
    };

    // 확대 및 축소
    canvas.addEventListener("wheel", function(event) {
        event.preventDefault();

        radius += event.deltaY * 0.005;
        radius = Math.max(3.5, Math.min(12.0, radius));

        render();
    }, { passive: false });

    updateScene();
};

function render() {

    gl.clear(
        gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT
    );

    eye = vec3(
        radius * Math.cos(phi) * Math.sin(theta),
        radius * Math.sin(phi),
        radius * Math.cos(phi) * Math.cos(theta)
    );

    modelViewMatrix = lookAt(eye, at, up);

    projectionMatrix = perspective(
        45.0,
        canvas.width / canvas.height,
        0.1,
        100.0
    );

    gl.uniformMatrix4fv(
        modelViewMatrixLoc,
        false,
        flatten(modelViewMatrix)
    );

    gl.uniformMatrix4fv(
        projectionMatrixLoc,
        false,
        flatten(projectionMatrix)
    );

    // 전체 공간 경계
    gl.uniform4fv(
        colorLoc,
        flatten(vec4(0.6, 0.7, 0.8, 1.0))
    );

    gl.drawArrays(gl.LINES, 0, 24);

    // Octree 분할선
    if (showOctree) {

        gl.uniform4fv(
            colorLoc,
            flatten(vec4(0.4, 0.5, 0.6, 1.0))
        );

        gl.drawArrays(
            gl.LINES,
            24,
            linesArray.length - 24
        );
    }

    // 탐색 영역 경계선
    gl.uniform4fv(
        colorLoc,
        flatten(vec4(1.0, 0.8, 0.25, 1.0))
    );

    gl.drawArrays(
        gl.LINES,
        linesArray.length,
        queryLines.length
    );

    // 일반 객체
    gl.uniform4fv(
        colorLoc,
        flatten(vec4(0.3, 0.7, 1.0, 1.0))
    );

    gl.drawArrays(
        gl.POINTS,
        linesArray.length + queryLines.length,
        normalPoints.length
    );

    // 탐색된 객체
    gl.uniform4fv(
        colorLoc,
        flatten(vec4(1.0, 0.8, 0.25, 1.0))
    );

    gl.drawArrays(
        gl.POINTS,
        linesArray.length + queryLines.length
            + normalPoints.length,
        foundPoints.length
    );
}

// 두 탐색 방식의 평균 실행 시간 측정
function measureTime(min, max) {

    var repeat = 1000;
    var start;
    var bruteTime;
    var treeTime;

    // Brute Force 실행 시간 측정
    start = performance.now();

    for (var i = 0; i < repeat; i++) {
        bruteForceSearch(pointsArray, min, max);
    }

    bruteTime = (performance.now() - start) / repeat;

    // Octree 실행 시간 측정
    start = performance.now();

    for (var i = 0; i < repeat; i++) {

        var result = {
            points: [],
            checked: 0,
            visited: 0
        };

        octreeSearch(root, min, max, result);
    }

    treeTime = (performance.now() - start) / repeat;

    // 평균 실행 시간 출력
    document.getElementById("bruteTime").textContent
        = bruteTime.toFixed(4) + " ms";

    document.getElementById("treeTime").textContent
        = treeTime.toFixed(4) + " ms";
}
