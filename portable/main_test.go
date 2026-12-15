package main

import (
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestViewer(t *testing.T) {
	const host = "127.0.0.1:19101"
	h := viewer(host, fstest.MapFS{"index.html": {Data: []byte("OK")}, "static/app.js": {Data: []byte("var value=1")}})
	for _, test := range []struct {
		method, host, path, origin string
		code                       int
	}{
		{"GET", host, "/", "", 200}, {"HEAD", host, "/static/app.js", "", 200}, {"POST", host, "/", "", 405},
		{"GET", "example.org", "/", "", 403}, {"GET", host, "/", "https://example.org", 403},
		{"GET", host, "/static/", "", 404}, {"GET", host, "/../README.md", "", 404}, {"GET", host, "/missing", "", 404},
	} {
		req := httptest.NewRequest(test.method, "http://"+test.host+test.path, nil)
		req.Header.Set("Origin", test.origin)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != test.code {
			t.Errorf("%+v: got %d", test, w.Code)
		}
	}
}
