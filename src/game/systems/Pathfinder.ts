export interface TilePoint
{
    x: number;
    y: number;
}

/** Anything with a tile grid that can say which tiles are solid. */
export interface Grid
{
    readonly cols: number;
    readonly rows: number;
    isBlocked (tx: number, ty: number): boolean;
}

const SQRT2 = Math.SQRT2;

// 8 directions. Diagonals cost sqrt(2).
const NEIGHBOURS = [
    { dx: 1, dy: 0, cost: 1 }, { dx: -1, dy: 0, cost: 1 },
    { dx: 0, dy: 1, cost: 1 }, { dx: 0, dy: -1, cost: 1 },
    { dx: 1, dy: 1, cost: SQRT2 }, { dx: -1, dy: 1, cost: SQRT2 },
    { dx: 1, dy: -1, cost: SQRT2 }, { dx: -1, dy: -1, cost: SQRT2 },
];

/** Minimal binary min-heap keyed by `f`. Duplicates are allowed (lazy deletion). */
class MinHeap
{
    private nodes: number[] = [];
    private keys: number[] = [];

    get size () { return this.nodes.length; }

    push (node: number, key: number)
    {
        let i = this.nodes.length;
        this.nodes.push(node);
        this.keys.push(key);

        while (i > 0)
        {
            const parent = (i - 1) >> 1;
            if (this.keys[parent] <= this.keys[i]) { break; }
            this.swap(i, parent);
            i = parent;
        }
    }

    pop (): number
    {
        const top = this.nodes[0];
        const lastNode = this.nodes.pop()!;
        const lastKey = this.keys.pop()!;

        if (this.nodes.length > 0)
        {
            this.nodes[0] = lastNode;
            this.keys[0] = lastKey;

            let i = 0;
            for (;;)
            {
                const l = i * 2 + 1;
                const r = l + 1;
                let smallest = i;
                if (l < this.nodes.length && this.keys[l] < this.keys[smallest]) { smallest = l; }
                if (r < this.nodes.length && this.keys[r] < this.keys[smallest]) { smallest = r; }
                if (smallest === i) { break; }
                this.swap(i, smallest);
                i = smallest;
            }
        }

        return top;
    }

    private swap (a: number, b: number)
    {
        [this.nodes[a], this.nodes[b]] = [this.nodes[b], this.nodes[a]];
        [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
    }
}

/**
 * A* over a tile grid. Returns tiles from `start` to `goal` inclusive,
 * or null if either end is solid or no route exists.
 * Diagonal steps are not allowed to cut corners past solid tiles.
 */
export function findPath (grid: Grid, start: TilePoint, goal: TilePoint): TilePoint[] | null
{
    const { cols, rows } = grid;

    if (grid.isBlocked(start.x, start.y) || grid.isBlocked(goal.x, goal.y)) { return null; }

    const index = (x: number, y: number) => y * cols + x;
    const total = cols * rows;
    const cost = new Float32Array(total).fill(Infinity);
    const parent = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);

    const heuristic = (x: number, y: number) =>
    {
        const dx = Math.abs(x - goal.x);
        const dy = Math.abs(y - goal.y);
        return dx + dy + (SQRT2 - 2) * Math.min(dx, dy); // octile distance
    };

    const startIndex = index(start.x, start.y);
    const goalIndex = index(goal.x, goal.y);

    const open = new MinHeap();
    cost[startIndex] = 0;
    open.push(startIndex, heuristic(start.x, start.y));

    while (open.size > 0)
    {
        const current = open.pop();
        if (closed[current]) { continue; }
        closed[current] = 1;

        if (current === goalIndex) { return rebuild(parent, current, cols); }

        const cx = current % cols;
        const cy = (current - cx) / cols;

        for (const { dx, dy, cost: step } of NEIGHBOURS)
        {
            const nx = cx + dx;
            const ny = cy + dy;

            if (grid.isBlocked(nx, ny)) { continue; }
            if (dx !== 0 && dy !== 0 && (grid.isBlocked(cx + dx, cy) || grid.isBlocked(cx, cy + dy))) { continue; }

            const ni = index(nx, ny);
            if (closed[ni]) { continue; }

            const newCost = cost[current] + step;
            if (newCost < cost[ni])
            {
                cost[ni] = newCost;
                parent[ni] = current;
                open.push(ni, newCost + heuristic(nx, ny));
            }
        }
    }

    return null;
}

function rebuild (parent: Int32Array, end: number, cols: number): TilePoint[]
{
    const path: TilePoint[] = [];

    for (let i = end; i !== -1; i = parent[i])
    {
        const x = i % cols;
        path.push({ x, y: (i - x) / cols });
    }

    return path.reverse();
}
