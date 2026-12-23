package main

import (
	"bufio"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

type ModelConfig struct {
	Run                        string
	Window, Groups, Categories int
	Alpha, Decay               float64
	Weights                    []float64
	Events, Keys               []string
}
type weights map[string][]float32

// Keep incomplete items available in the archive search, but don't push packaging
// and broken items into product recommendations.
var incomplete = regexp.MustCompile(`(?i)\b(empty box(es)?|parts only|for parts|manual only|box only|case only|no games?|replacement case|not working|broken|as is|for repair)\b`)

type Model struct {
	ModelConfig
	w          weights
	linear     *os.File
	products   map[int]*Product
	byGroup    [][]*Product
	items      []*Product
	brands     []string
	categories []string
}
type Product struct {
	ID         int     `json:"id"`
	G          int     `json:"g"`
	C          int     `json:"c,omitempty"`
	Meta       []int   `json:"meta,omitempty"`
	Title      string  `json:"title"`
	Price      float64 `json:"price"`
	Brand      string  `json:"brand"`
	Cat        string  `json:"cat"`
	Sub        string  `json:"sub"`
	Detail     string  `json:"detail"`
	Condition  string  `json:"condition"`
	name       string
	search     string
	incomplete bool
	vector     [64]float32
}
type Action struct {
	ID    int `json:"id"`
	Event int `json:"event"` // 0..5 in MerRec order
}
type Prediction struct {
	Items     []*Product `json:"items"`
	Attention []float64  `json:"attention"`
	Top       []int      `json:"top"` // unfiltered group ranking
	MS        float64    `json:"ms"`
}

func readNetwork(path string) (weights, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	w := weights{}
	for {
		var dims [2]uint32
		err = binary.Read(f, binary.LittleEndian, &dims)
		if err == io.EOF {
			break
		}
		if err != nil || dims[0] > 100 || dims[1] > 4000000 {
			return nil, fmt.Errorf("network.bin: неверный формат")
		}
		name := make([]byte, dims[0])
		if _, err = io.ReadFull(f, name); err != nil {
			return nil, err
		}
		a := make([]float32, dims[1])
		if err = binary.Read(f, binary.LittleEndian, a); err != nil {
			return nil, err
		}
		w[string(name)] = a
	}
	for name, n := range map[string]int{
		"group_emb.weight": 12290 * 128, "cat_emb.weight": 303 * 32, "event_emb.weight": 8 * 16,
		"brand_emb.weight": 16107 * 16, "sub_emb.weight": 2880 * 16, "title_emb.weight": 32768 * 32,
		"candidate": 12288 * 64, "attn.weight": 128, "attn.bias": 1,
		"history_proj.weight": 176 * 64, "query_proj.weight": 64 * 256,
		"mlp.0.weight": 256 * 464, "mlp.0.bias": 256, "mlp.3.weight": 12288 * 256, "mlp.3.bias": 12288,
		"gru.weight_ih_l0": 384 * 176, "gru.weight_hh_l0": 384 * 128, "gru.bias_ih_l0": 384, "gru.bias_hh_l0": 384,
		"gru.weight_ih_l1": 384 * 128, "gru.weight_hh_l1": 384 * 128, "gru.bias_ih_l1": 384, "gru.bias_hh_l1": 384,
	} {
		if len(w[name]) != n {
			return nil, fmt.Errorf("network.bin: %s", name)
		}
	}
	return w, nil
}
func row(matrix []float32, i, n int) []float32 { return matrix[i*n : (i+1)*n] }
func (m *Model) encode(p *Product) error {
	if p.G < 0 || p.G >= m.Groups || p.C < 1 || p.C > m.Categories+1 || len(p.Meta) < 3 || len(p.Meta) > 12 ||
		p.Meta[0] < 1 || p.Meta[0] >= 16107 || p.Meta[1] < 1 || p.Meta[1] >= 2880 {
		return fmt.Errorf("items.jsonl: %d", p.ID)
	}
	copy(p.vector[:16], row(m.w["brand_emb.weight"], p.Meta[0], 16))
	copy(p.vector[16:32], row(m.w["sub_emb.weight"], p.Meta[1], 16))
	for _, id := range p.Meta[2:] {
		if id < 1 || id >= 32768 {
			return fmt.Errorf("items.jsonl: %d", p.ID)
		}
		for j, v := range row(m.w["title_emb.weight"], id, 32) {
			p.vector[32+j] += v
		}
	}
	for j := 32; j < 64; j++ {
		p.vector[j] /= float32(len(p.Meta) - 2)
	}
	p.Meta = nil
	p.name = strings.ToLower(strings.TrimSpace(p.Title))
	p.incomplete = incomplete.MatchString(p.name)
	p.search = strings.ToLower(strings.Join([]string{p.Title, p.Brand, p.Cat, p.Sub, p.Detail, rus[p.Cat], rus[p.Sub]}, " "))
	return nil
}
func loadModel(dir string) (*Model, error) {
	m := &Model{products: map[int]*Product{}}
	cfg, err := os.ReadFile(filepath.Join(dir, "model.json"))
	if err != nil {
		return nil, err
	}
	if err = json.Unmarshal(cfg, &m.ModelConfig); err != nil {
		return nil, err
	}
	if m.Window != 50 || m.Groups != 12288 || m.Categories != 301 || len(m.Keys) != m.Groups || len(m.Weights) != 6 || len(m.Events) != 6 || m.Alpha != .95 {
		return nil, fmt.Errorf("Несовместимая версия модели")
	}
	if m.w, err = readNetwork(filepath.Join(dir, "network.bin")); err != nil {
		return nil, err
	}
	f, err := os.Open(filepath.Join(dir, "items.jsonl"))
	if err != nil {
		return nil, err
	}
	defer f.Close()
	brands, cat := map[string]int{}, map[string]int{}
	m.byGroup = make([][]*Product, m.Groups)
	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		p := &Product{}
		if err = json.Unmarshal(scanner.Bytes(), p); err != nil {
			return nil, err
		}
		if err = m.encode(p); err != nil {
			return nil, err
		}
		m.byGroup[p.G] = append(m.byGroup[p.G], p)
		m.products[p.ID] = p
		m.items = append(m.items, p)
		brands[p.Brand]++
		cat[p.Cat]++
	}
	if err = scanner.Err(); err != nil {
		return nil, err
	}
	if len(m.products) < 50000 || len(m.products) != len(m.items) {
		return nil, fmt.Errorf("Не удалось прочитать полный каталог")
	}
	for b := range brands {
		if b != "" {
			m.brands = append(m.brands, b)
		}
	}
	sort.Slice(m.brands, func(i, j int) bool {
		a, b := m.brands[i], m.brands[j]
		if brands[a] != brands[b] {
			return brands[a] > brands[b]
		}
		return a < b
	})
	for k := range cat {
		m.categories = append(m.categories, k)
	}
	sort.Slice(m.categories, func(i, j int) bool { return rus[m.categories[i]] < rus[m.categories[j]] })
	// Mix groups in the catalog instead of showing many products from a single group in a row.
	m.items = m.items[:0]
	for i := 0; ; i++ {
		before := len(m.items)
		for _, list := range m.byGroup {
			if i < len(list) {
				m.items = append(m.items, list[i])
			}
		}
		if before == len(m.items) {
			break
		}
	}
	m.linear, err = os.Open(filepath.Join(dir, "ridge.bin"))
	if err != nil {
		return nil, err
	}
	stat, err := m.linear.Stat()
	if err != nil || stat.Size() != int64(m.Groups*(m.Groups+m.Categories+12)*4) {
		m.linear.Close()
		return nil, fmt.Errorf("Повреждена матрица ridge.bin")
	}
	return m, nil
}

func dot(a, b []float32) float32 {
	b = b[:len(a)]
	var s0, s1, s2, s3 float32
	for i := 0; i < len(a); i += 4 {
		s0 += a[i] * b[i]
		s1 += a[i+1] * b[i+1]
		s2 += a[i+2] * b[i+2]
		s3 += a[i+3] * b[i+3]
	}
	return (s0 + s1) + (s2 + s3)
}
func affine(matrix, bias, x []float32) []float32 {
	n := len(x)
	y := make([]float32, len(matrix)/n)
	for i := range y {
		y[i] = dot(x, row(matrix, i, n))
		if bias != nil {
			y[i] += bias[i]
		}
	}
	return y
}
func sigmoid(x float32) float32 { return float32(1 / (1 + math.Exp(-float64(x)))) }
func (w weights) cell(layer string, x, h []float32) []float32 {
	// PyTorch GRU gate order: reset, update, new. The reset gate also scales b_hn.
	a := affine(w["gru.weight_ih_"+layer], w["gru.bias_ih_"+layer], x)
	b := affine(w["gru.weight_hh_"+layer], w["gru.bias_hh_"+layer], h)
	next := make([]float32, 128)
	for j := range next {
		r := sigmoid(a[j] + b[j])
		z := sigmoid(a[128+j] + b[128+j])
		n := float32(math.Tanh(float64(a[256+j] + r*b[256+j])))
		next[j] = (1-z)*n + z*h[j]
	}
	return next
}
func (m *Model) neural(history []Action) ([]float32, []float64) {
	w := m.w
	var x []float32
	h0, h1 := make([]float32, 128), make([]float32, 128)
	states := make([][]float32, len(history))
	att := make([]float64, len(history))
	maxLogit := math.Inf(-1)
	for t, step := range history {
		p := m.products[step.ID]
		x = make([]float32, 176)
		copy(x, row(w["group_emb.weight"], p.G+2, 128))
		copy(x[128:], row(w["cat_emb.weight"], p.C, 32))
		copy(x[160:], row(w["event_emb.weight"], step.Event+2, 16))
		for j, v := range affine(w["history_proj.weight"], nil, p.vector[:]) {
			x[j] += v
		}
		h0 = w.cell("l0", x, h0)
		h1 = w.cell("l1", h0, h1)
		states[t] = h1
		att[t] = float64(dot(h1, w["attn.weight"]) + w["attn.bias"][0])
		maxLogit = math.Max(att[t], maxLogit)
	}
	var total float64
	for i, v := range att {
		att[i] = math.Exp(v - maxLogit)
		total += att[i]
	}
	in := make([]float32, 464)
	copy(in, h1)
	copy(in[256:], x) // last 32 slots are the guest user embedding
	for i := range states {
		att[i] /= total
		for j, v := range states[i] {
			in[128+j] += float32(att[i]) * v
		}
	}
	hidden := affine(w["mlp.0.weight"], w["mlp.0.bias"], in)
	for i, v := range hidden {
		if v < 0 {
			hidden[i] = 0
		}
	}
	scores := affine(w["mlp.3.weight"], w["mlp.3.bias"], hidden)
	query := affine(w["query_proj.weight"], nil, hidden)
	for i, v := range affine(w["candidate"], nil, query) {
		scores[i] += v / 8
	}
	return scores, att
}
func (m *Model) profile(history []Action) ([]float32, []float32, error) {
	weights := make([]float64, len(history))
	total := 0.
	for i, s := range history {
		weights[i] = m.Weights[s.Event] * math.Pow(m.Decay, float64(len(history)-i-1))
		total += weights[i]
	}
	q := make([]float32, 64)
	sparse := make(map[int]float32)
	for i, s := range history {
		factor := float32(weights[i] / total)
		p := m.products[s.ID]
		sparse[p.G+2] += factor
		sparse[p.C+m.Groups+2] += factor
		sparse[s.Event+2+m.Groups+m.Categories+4] += factor
		for j, v := range p.vector {
			q[j] += factor * v
		}
	}
	// Read the few active rows only. The 619 MB matrix is never loaded as a whole.
	keys := make([]int, 0, len(sparse))
	for k := range sparse {
		keys = append(keys, k)
	}
	sort.Ints(keys)
	y := make([]float32, m.Groups)
	buf := make([]byte, 4*m.Groups)
	for _, k := range keys {
		if _, err := m.linear.ReadAt(buf, int64(k*len(buf))); err != nil {
			return nil, nil, err
		}
		factor := sparse[k]
		for i := range y {
			y[i] += factor * math.Float32frombits(binary.LittleEndian.Uint32(buf[4*i:]))
		}
	}
	return y, q, nil
}
func normalize(x []float32) {
	var mean, v float64
	for _, num := range x {
		mean += float64(num)
	}
	mean /= float64(len(x))
	for _, num := range x {
		d := float64(num) - mean
		v += d * d
	}
	sd := math.Max(math.Sqrt(v/float64(len(x))), 1e-8)
	for i, num := range x {
		x[i] = float32((float64(num) - mean) / sd)
	}
}
func (m *Model) predict(history []Action) (Prediction, error) {
	start := time.Now()
	out := Prediction{Attention: []float64{}}
	if len(history) > m.Window {
		return out, fmt.Errorf("Максимум %d действий", m.Window)
	}
	excluded := map[int]bool{}
	names := map[string]bool{}
	for _, s := range history {
		p := m.products[s.ID]
		if p == nil || s.Event < 0 || s.Event >= len(m.Events) {
			return out, fmt.Errorf("Проверьте товар и действие")
		}
		excluded[s.ID] = true
		names[p.name] = true
	}
	ranked := make([]int, m.Groups)
	for i := range ranked {
		ranked[i] = i
	}
	var profile []float32
	if len(history) > 0 {
		lin, q, err := m.profile(history)
		if err != nil {
			return out, err
		}
		profile = q
		net, att := m.neural(history)
		out.Attention = att
		normalize(lin)
		normalize(net)
		scores := make([]float64, m.Groups)
		for i := range scores {
			scores[i] = (1-m.Alpha)*float64(lin[i]) + m.Alpha*float64(net[i])
		}
		sort.SliceStable(ranked, func(i, j int) bool { return scores[ranked[i]] > scores[ranked[j]] })
	}
	out.Top = ranked[:10]
	// One representative from each group, ordered by model group rank.
	// Within a group, prefer the listing closest to the weighted metadata profile.
	for _, g := range ranked {
		var best *Product
		score := math.Inf(-1)
		for _, p := range m.byGroup[g] {
			if excluded[p.ID] || names[p.name] || p.incomplete {
				continue
			}
			if len(profile) == 0 {
				best = p
				break
			}
			v := p.vector[:]
			sim := float64(dot(profile, v)) / math.Sqrt(math.Max(float64(dot(v, v)), 1e-12))
			if sim > score {
				best, score = p, sim
			}
		}
		if best != nil {
			out.Items = append(out.Items, best)
			names[best.name] = true
		}
		if len(out.Items) == 10 {
			break
		}
	}
	out.MS = float64(time.Since(start).Microseconds()) / 1000
	return out, nil
}
