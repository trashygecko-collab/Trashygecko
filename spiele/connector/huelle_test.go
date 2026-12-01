package main

// Die Tests rufen die Handler durch die echte withIdentity-Hülle auf – so, wie
// der Server es tut. Sie prüft das Token eines bekannten Platzes; deshalb hängt
// mitToken das Token des Platzes an die Adresse (früher riefen die Tests die
// Handler ohne Hülle auf, da war das Token egal).

func mitToken(code, id, ziel string) string {
	mu.Lock()
	defer mu.Unlock()
	if room := rooms[code]; room != nil {
		if p, ok := room.Players[id]; ok && p.Token != "" {
			if ziel[len(ziel)-1] == '?' || ziel[len(ziel)-1] == '&' {
				return ziel + "token=" + p.Token
			}
			return ziel + "&token=" + p.Token
		}
	}
	return ziel
}
