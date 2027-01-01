# three-gtao

three.js 0.187.0 の `GTAOPass` と、それが使うシェーダー2つ（MIT、[LICENSE](LICENSE)）。型は `@types/three` 0.187.0 のもの。

three 0.188 で WebGL 版の AO パスが削除され、後継は WebGPURenderer 専用になった（[mrdoob/three.js#36077](https://github.com/mrdoob/three.js/pull/36077)）。`/reading` の陰影を保つために取り込んだ。import のパス以外は元のまま。`/reading` を WebGPURenderer に移したら、`GTAONode` に置き換えてこのフォルダを消す。
