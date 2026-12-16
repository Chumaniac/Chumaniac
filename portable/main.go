// A read-only offline viewer. Only the embedded site is served, never the working directory.
package main

import (
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

//go:embed web
var site embed.FS
var product, port string

func viewer(host string, files fs.FS) http.Handler {
	static := http.FileServerFS(files)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+host) {
			http.Error(w, "Local use only", http.StatusForbidden)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			http.Error(w, "Read only", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			name = "index.html"
		}
		if entry, err := fs.Stat(files, name); err != nil || !entry.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		if strings.HasSuffix(name, ".js") {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		} else if strings.HasSuffix(name, ".webp") {
			w.Header().Set("Content-Type", "image/webp")
		}
		static.ServeHTTP(w, r)
	})
}

func main() {
	quiet := flag.Bool("no-open", false, "Skip opening a browser")
	flag.Parse()
	if product == "" || port == "" {
		log.Fatal("Use the portable build script.")
	}
	host := "127.0.0.1:" + port
	listener, err := net.Listen("tcp4", host)
	if err != nil {
		log.Fatalf("%s: port %s unavailable. Close the other instance and retry.", product, port)
	}
	web, err := fs.Sub(site, "web")
	if err != nil {
		log.Fatal(err)
	}
	addr := "http://" + host + "/"
	fmt.Printf("%s  %s\nKeep this window open. Press Ctrl+C to quit.\n", product, addr)
	if !*quiet {
		var opener *exec.Cmd
		switch runtime.GOOS {
		case "windows":
			opener = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", addr)
		case "darwin":
			opener = exec.Command("open", addr)
		default:
			opener = exec.Command("xdg-open", addr)
		}
		go func() {
			if err := opener.Run(); err != nil {
				fmt.Println("Open the address above in your browser.")
			}
		}()
	}
	server := &http.Server{Handler: viewer(host, web), ReadHeaderTimeout: 5 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	log.Fatal(server.Serve(listener))
}
