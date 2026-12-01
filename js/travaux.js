// Une seule page pour tous les contenus en attente.
const params = new URLSearchParams(location.search);
const article = params.get('article');
const contenu = params.get('contenu');
let titre = '';
let retour = 'index.html';
if (article && /^[1-7][AB]$/.test(article)) {
    titre = 'Article ' + article + (params.get('titre') ? ' — ' + params.get('titre') : '');
    retour = 'index.html#article-' + article.toLowerCase();
    document.querySelector('#work-kind').textContent = 'Dans les coulisses de la rédaction';
} else if (contenu === 'pdf' || contenu === 'teaser') {
    titre = contenu === 'pdf' ? 'Le magazine au format PDF' : 'La vidéo teaser';
    retour = 'index.html#magazine';
}
if (titre) {
    document.querySelector('#work-title').textContent = titre;
    document.querySelector('#work-request').hidden = false;
}
document.querySelector('#work-return').href = retour;
