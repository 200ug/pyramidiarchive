package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const (
	YLE_DAILY_GAME_URL = "https://sanapyramidi.yle.fi/api/sanapyramidi/game/daily/Yle%20Oppiminen"
	DEFAULT_DATA_DIR   = "data"
	DAILY_FILE_NAME    = "daily.json"
)

// Ensure structure follows <year>/<month>/<individual_dates>.
func ensure_dirs(t time.Time, d string) string {
	fp := filepath.Join(d, t.Format("2006"), t.Format("01"), t.Format("02"))
	if err := os.MkdirAll(fp, os.ModePerm); err != nil {
		log.Fatalln(err)
	}
	return fp
}

func fetchDaily(ctx context.Context) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, YLE_DAILY_GAME_URL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status: %s", resp.Status)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}

	if !json.Valid(body) {
		return nil, fmt.Errorf("response is not valid JSON")
	}

	return body, nil
}

func writeFileAtomic(path string, data []byte) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), ".daily-*.tmp")
	if err != nil {
		return err
	}

	tmpName := tmp.Name()
	defer os.Remove(tmpName)

	if _, err := tmp.Write(data); err != nil {
		tmp.Close()

		return err
	}

	if err := tmp.Close(); err != nil {
		return err
	}

	if err := os.Chmod(tmpName, 0o644); err != nil {
		return err
	}

	return os.Rename(tmpName, path)
}

func run(baseDir string) {
	t := time.Now()
	dayDir := ensure_dirs(t, baseDir)
	fp := filepath.Join(dayDir, DAILY_FILE_NAME)

	if _, err := os.Stat(fp); err == nil {
		log.Printf("daily.json already exists for %s", dayDir)
		return
	} else if !errors.Is(err, os.ErrNotExist) {
		log.Fatalln(err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	body, err := fetchDaily(ctx)
	if err != nil {
		log.Fatalln(err)
	}

	if err := writeFileAtomic(fp, body); err != nil {
		log.Fatalln(err)
	}

	log.Printf("saved %s", fp)
}

func main() {
	log.Println("pyramidiarchive beta")
	run(DEFAULT_DATA_DIR)
}
