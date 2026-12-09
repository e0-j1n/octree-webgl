
var maxPoints = 12;
var maxDepth = 3;

// Octree 생성
function buildOctree(min, max, points, depth) {

    var node = {
        min: min,
        max: max,
        points: points,
        children: [],
        depth: depth
    };

    // 재귀 종료 조건
    if (points.length <= maxPoints || depth >= maxDepth) {
        return node;
    }

    // 각 축의 중간 좌표
    var mid = [
        (min[0] + max[0]) / 2,
        (min[1] + max[1]) / 2,
        (min[2] + max[2]) / 2
    ];

    var groups = [[], [], [], [], [], [], [], []];

    // 객체를 8개의 하위 공간으로 분류
    for (var i = 0; i < points.length; i++) {
        var p = points[i];
        var index = 0;

        if (p[0] >= mid[0]) index += 1;
        if (p[1] >= mid[1]) index += 2;
        if (p[2] >= mid[2]) index += 4;

        groups[index].push(p);
    }

    // 8개의 하위 노드 생성
    for (var i = 0; i < 8; i++) {

        var x = i % 2;
        var y = Math.floor(i / 2) % 2;
        var z = Math.floor(i / 4);

        var childMin = [
            x ? mid[0] : min[0],
            y ? mid[1] : min[1],
            z ? mid[2] : min[2]
        ];

        var childMax = [
            x ? max[0] : mid[0],
            y ? max[1] : mid[1],
            z ? max[2] : mid[2]
        ];

        node.children.push(
            buildOctree(
                childMin,
                childMax,
                groups[i],
                depth + 1
            )
        );
    }

    // 객체는 최종 하위 노드에서 관리
    node.points = [];

    return node;
}

// 점이 탐색 영역 내부에 있는지 검사
function containsPoint(p, min, max) {

    for (var i = 0; i < 3; i++) {
        if (p[i] < min[i] || p[i] > max[i]) {
            return false;
        }
    }

    return true;
}

// 노드와 탐색 영역의 교차 여부 검사
function intersects(node, min, max) {

    for (var i = 0; i < 3; i++) {
        if (node.max[i] < min[i] ||
            node.min[i] > max[i]) {
            return false;
        }
    }

    return true;
}

// Brute Force 탐색
function bruteForceSearch(points, min, max) {

    var result = {
        points: [],
        checked: 0
    };

    for (var i = 0; i < points.length; i++) {

        result.checked++;

        if (containsPoint(points[i], min, max)) {
            result.points.push(points[i]);
        }
    }

    return result;
}

// Octree 탐색
function octreeSearch(node, min, max, result) {

    result.visited++;

    // 교차하지 않는 공간은 탐색하지 않음
    if (!intersects(node, min, max)) {
        return;
    }

    // 최종 하위 노드의 객체 검사
    if (node.children.length === 0) {

        for (var i = 0; i < node.points.length; i++) {

            result.checked++;

            if (containsPoint(node.points[i], min, max)) {
                result.points.push(node.points[i]);
            }
        }

    } else {

        // 하위 노드 재귀 탐색
        for (var i = 0; i < node.children.length; i++) {
            octreeSearch(
                node.children[i], min, max, result
            );
        }
    }
}

// 두 탐색 결과 비교
function sameResults(a, b) {

    if (a.length !== b.length) {
        return false;
    }

    var remaining = b.slice();

    for (var i = 0; i < a.length; i++) {

        var index = remaining.indexOf(a[i]);

        if (index === -1) {
            return false;
        }

        remaining.splice(index, 1);
    }

    return true;
}
