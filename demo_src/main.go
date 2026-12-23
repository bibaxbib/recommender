package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"sort"
	"strconv"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

//go:embed web/*
var web embed.FS

var rus = map[string]string{
	"Arts & Crafts": "Творчество", "Beauty": "Красота", "Books": "Книги", "Electronics": "Электроника",
	"Garden & Outdoor": "Сад и дача", "Handmade": "Ручная работа", "Home": "Для дома", "Kids": "Детям",
	"Men": "Мужчинам", "Office": "Офис", "Other": "Другое", "Pet Supplies": "Зоотовары",
	"Sports & outdoors": "Спорт и отдых", "Tools": "Инструменты", "Toys & Collectibles": "Игрушки и хобби",
	"Vintage & collectibles": "Винтаж", "Women": "Женщинам",
	"Shoes": "Обувь · кроссовки", "Athletic apparel": "Спортивная одежда", "Makeup": "Макияж · косметика",
	"Women's handbags": "Сумки", "Cameras & photography": "Фотокамеры · фотоаппараты", "Video games & consoles": "Игры и консоли",
	"Skin care": "Уход за кожей", "Jewelry": "Украшения", "Fragrance": "Парфюмерия · духи",
	"Cell phones & accessories": "Телефоны", "Dresses": "Платья", "Tops & blouses": "Топы и блузки", "Sweaters": "Свитеры",
	"Home decor": "Декор", "Computers & Laptops": "Компьютеры и ноутбуки", "Headphones & MP3 Players": "Наушники",
	"Building Toys": "Конструкторы", "Action Figures & Accessories": "Фигурки", "Collectibles & Hobbies": "Коллекции",
	"Computer Components & Parts": "Комплектующие для ПК",
	"Stuffed Animals & Plush":     "Мягкие игрушки", "Bags and purses": "Сумки", "Jeans": "Джинсы",
	"Wearables": "Умные часы", "Girls dresses": "Платья для девочек", "Trading Cards": "Карточки",
	"Dolls & Accessories": "Куклы", "Home Audio": "Аудио", "Music": "Музыка", "Tops": "Футболки",
}

type scenario struct {
	Name  string   `json:"name"`
	Icon  string   `json:"icon"`
	Steps []Action `json:"steps"`
}

var presets = []scenario{
	{"Спорт", "shoe", []Action{{9921581, 0}, {148668083, 0}, {148668083, 1}, {93085823, 0}, {93085823, 2}}},
	{"Геймер", "game", []Action{{68611714, 0}, {61876636, 0}, {231972904, 0}, {56531580, 1}, {208113655, 2}}},
	{"Косметика", "beauty", []Action{{90609165, 0}, {25136099, 0}, {237185944, 1}, {71063255, 0}, {71063255, 2}}},
	{"Фотограф", "camera", []Action{{85869309, 0}, {45238146, 0}, {55191285, 1}, {147796196, 0}, {147796196, 2}}},
	{"Родитель", "baby", []Action{{144660258, 0}, {240060777, 0}, {99481326, 1}, {79296122, 0}, {79296122, 2}}},
	{"Мода", "bag", []Action{{195977810, 0}, {206355747, 0}, {122241646, 1}, {35749162, 0}, {35749162, 2}}},
	{"Kitty + ПК", "mix", []Action{{95175455, 0}, {181595956, 0}, {18917049, 0}, {233199978, 0}, {27350969, 0}}},
}

func (m *Model) setup() ([]byte, error) {
	lookup := map[int]*Product{}
	for _, p := range presets {
		for _, s := range p.Steps {
			if m.products[s.ID] == nil {
				return nil, fmt.Errorf("В каталоге отсутствует товар сценария %d", s.ID)
			}
			lookup[s.ID] = m.products[s.ID]
		}
	}
	sets := map[string]map[string]bool{}
	for _, p := range m.items {
		if sets[p.Cat] == nil {
			sets[p.Cat] = map[string]bool{}
		}
		if p.Sub != "" {
			sets[p.Cat][p.Sub] = true
		}
	}
	subs := map[string][]string{}
	for c, group := range sets {
		for s := range group {
			subs[c] = append(subs[c], s)
		}
		sort.Strings(subs[c])
	}
	return json.Marshal(map[string]any{"presets": presets, "lookup": lookup, "count": len(m.items),
		"groups": m.Groups, "cats": m.categories, "subcats": subs, "labels": rus, "brands": m.brands,
		"alpha": m.Alpha, "window": m.Window, "events": m.Events})
}
func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(v)
}
func (m *Model) catalog(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	if page < 0 || page > 10000 {
		page = 0
	}
	search := strings.Fields(strings.ToLower(q.Get("q")))
	cat, sub := q.Get("cat"), q.Get("sub")
	brand := strings.ToLower(strings.TrimSpace(q.Get("brand")))
	low, _ := strconv.ParseFloat(q.Get("min"), 64)
	high, _ := strconv.ParseFloat(q.Get("max"), 64)
	count := 0
	const size = 30
	batch := make([]*Product, 0, size)
nextItem:
	for _, p := range m.items {
		if (cat != "" && p.Cat != cat) || (sub != "" && p.Sub != sub) || p.Price < low ||
			(high > 0 && p.Price > high) || (brand != "" && !strings.Contains(strings.ToLower(p.Brand), brand)) {
			continue
		}
		for _, term := range search {
			if !strings.Contains(p.search, term) {
				continue nextItem
			}
		}
		if count >= page*size && len(batch) < size {
			batch = append(batch, p)
		}
		count++
	}
	reply(w, map[string]any{"items": batch, "count": count, "size": size})
}

func serve(m *Model, listen net.Listener, headless bool) error {
	setup, err := m.setup()
	if err != nil {
		return err
	}
	host := listen.Addr().String()
	url := "http://" + host
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/setup", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Write(setup)
	})
	mux.HandleFunc("GET /api/catalog", m.catalog)
	mux.HandleFunc("GET /api/ping", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) })
	mux.HandleFunc("POST /api/recommend", func(w http.ResponseWriter, r *http.Request) {
		var steps []Action
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384)).Decode(&steps) != nil {
			http.Error(w, "Некорректная история", 400)
			return
		}
		result, err := m.recommend(steps, r.URL.Query().Get("balance") == "1")
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		reply(w, result)
	})
	for path, typ := range map[string]string{"/": "text/html", "/app.js": "text/javascript", "/style.css": "text/css", "/icon.svg": "image/svg+xml"} {
		file := "web" + path
		if path == "/" {
			file += "index.html"
		}
		content, err := web.ReadFile(file)
		if err != nil {
			return err
		}
		mux.HandleFunc("GET "+path, func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != path {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", typ+"; charset=utf-8")
			w.Write(content)
		})
	}
	var last atomic.Int64
	last.Store(time.Now().Unix())
	srv := http.Server{ReadHeaderTimeout: 4 * time.Second, ReadTimeout: 10 * time.Second, IdleTimeout: 35 * time.Second, MaxHeaderBytes: 8192}
	srv.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != url) || r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			http.Error(w, "Local access only", 403)
			return
		}
		last.Store(time.Now().Unix())
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		mux.ServeHTTP(w, r)
	})
	if headless {
		fmt.Println(url)
	} else {
		if err := openBrowser(url); err != nil {
			return err
		}
	}
	go func() {
		for range time.Tick(15 * time.Second) {
			if time.Now().Unix()-last.Load() > 180 {
				srv.Close()
				return
			}
		}
	}()
	if err = srv.Serve(listen); err == http.ErrServerClosed {
		return nil
	}
	return err
}

func openBrowser(url string) error {
	action, target := syscall.StringToUTF16Ptr("open"), syscall.StringToUTF16Ptr(url)
	result, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW").Call(0,
		uintptr(unsafe.Pointer(action)), uintptr(unsafe.Pointer(target)), 0, 0, 1)
	if result <= 32 {
		return fmt.Errorf("Не удалось открыть браузер по умолчанию")
	}
	return nil
}
func run(headless bool) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	data := filepath.Join(filepath.Dir(exe), "data")
	if headless && len(os.Args) > 2 {
		data = os.Args[2]
	}
	m, err := loadModel(data)
	if err != nil {
		return err
	}
	defer m.linear.Close()
	addr := "127.0.0.1:0"
	if headless && len(os.Args) > 3 {
		addr = "127.0.0.1:" + os.Args[3]
	}
	ln, err := net.Listen("tcp4", addr)
	if err != nil {
		return err
	}
	defer ln.Close()
	return serve(m, ln, headless)
}
func main() {
	debug.SetMemoryLimit(350 << 20)
	headless := len(os.Args) > 1 && os.Args[1] == "--serve"
	if err := run(headless); err != nil {
		msg := "MerRec не удалось запустить. Распакуйте весь архив и проверьте папку data рядом с MerRec.exe.\n\n" + err.Error()
		if headless {
			io.WriteString(os.Stderr, msg)
		} else {
			content, title := syscall.StringToUTF16Ptr(msg), syscall.StringToUTF16Ptr("MerRec")
			syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0,
				uintptr(unsafe.Pointer(content)), uintptr(unsafe.Pointer(title)), 16)
		}
		os.Exit(1)
	}
}
