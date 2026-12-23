package main

import (
	"regexp"
	"slices"
	"time"
)

// Top and Attention always describe the model run on the full history.
// Original is included only for a requested side-by-side comparison.
type Feed struct {
	Prediction
	Original []*Product `json:"original,omitempty"`
	Reason   string     `json:"reason,omitempty"`
}

type topic struct{ category, sub string }

func (p *Product) topic() topic { return topic{p.Cat, p.Sub} }

var titleWord = regexp.MustCompile(`[\p{L}\p{N}]+`)

type phrase [2]string

func (p *Product) phrases() map[phrase]bool {
	words := titleWord.FindAllString(p.name, -1)
	unique := make(map[phrase]bool)
	for i := 1; i < len(words); i++ {
		unique[phrase{words[i-1], words[i]}] = true
	}
	return unique
}

// Match repeated interests across distinct listings. Several actions on the
// same product or repetitions in a single title count as one observation.
type interests struct {
	topics  map[topic]int
	phrases map[phrase]int
}

func (a interests) matches(p *Product) bool {
	if p.Sub != "" && a.topics[p.topic()] >= 2 {
		return true
	}
	for key := range p.phrases() {
		if a.phrases[key] >= 2 {
			return true
		}
	}
	return false
}

func (m *Model) recommend(history []Action, balance bool) (Feed, error) {
	start := time.Now()
	raw, err := m.predict(history)
	out := Feed{Prediction: raw}
	if err != nil || !balance || len(history) == 0 {
		return out, err
	}
	out.Original = raw.Items
	out.Items, out.Reason, err = m.balance(history, raw.Items)
	out.MS = float64(time.Since(start).Microseconds()) / 1000
	return out, err
}

func (m *Model) balance(history []Action, top []*Product) ([]*Product, string, error) {
	const limit, keep = 5, 3
	counts := make(map[topic]int)
	var dominant topic
	for _, p := range top {
		key := p.topic()
		counts[key]++
		if counts[key] > limit {
			dominant = key
		}
	}
	if dominant.sub == "" {
		return top, "diverse", nil
	}
	rest := make([]Action, 0, len(history))
	seen := make(map[int]bool)
	names := make(map[string]bool)
	other := interests{make(map[topic]int), make(map[phrase]int)}
	for _, step := range history {
		p := m.products[step.ID]
		names[p.name] = true
		if p.topic() == dominant {
			continue
		}
		rest = append(rest, step)
		if seen[p.ID] {
			continue
		}
		seen[p.ID] = true
		other.topics[p.topic()]++
		for key := range p.phrases() {
			other.phrases[key]++
		}
	}
	if len(rest)*2 <= len(history) {
		return top, "focused", nil
	}
	if !slices.ContainsFunc(rest, func(s Action) bool { return other.matches(m.products[s.ID]) }) {
		return top, "weak", nil
	}

	// Obtain at most ten alternatives from the same hybrid, in model order.
	// Never force a quota with unrelated or unavailable items.
	alt, err := m.predict(rest)
	if err != nil {
		return nil, "", err
	}
	groups := make(map[int]bool)
	for _, p := range top {
		groups[p.G] = true
		names[p.name] = true
	}
	items := slices.Clone(top)
	excess := counts[dominant] - limit
	for _, p := range alt.Items {
		if excess == 0 {
			break
		}
		if p.topic() == dominant || names[p.name] || groups[p.G] || !other.matches(p) {
			continue
		}
		for j := len(items) - 1; j >= keep; j-- {
			if items[j].topic() == dominant {
				copy(items[j:], items[j+1:])
				items[len(items)-1] = p
				groups[p.G], names[p.name] = true, true
				excess--
				break
			}
		}
	}
	if excess == counts[dominant]-limit {
		return top, "no_match", nil
	}
	return items, "adjusted", nil
}
