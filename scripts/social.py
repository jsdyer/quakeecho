"""Use each generated page's own canonical URL, title and summary for sharing."""
from html import escape
from html.parser import HTMLParser


class Head(HTMLParser):
    title = ''
    reading_title = False

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == 'title':
            self.reading_title = True
        if tag == 'link' and fields.get('rel') == 'canonical':
            self.url = fields['href']
        if tag == 'meta' and fields.get('name') == 'description':
            self.description = fields['content']

    def handle_data(self, data):
        if self.reading_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == 'title':
            self.reading_title = False


def add_previews(stage):
    for path in stage.rglob('index.html'):
        text = path.read_text()
        head = Head()
        head.feed(text.partition('</head>')[0])
        history = '/community/' in head.url
        filename = 'history.png' if history else 'shaking.png'
        if not (stage / filename).is_file():
            raise ValueError('Missing preview image ' + filename)
        alt = ('Quake Echo example showing annual magnitude 3+ earthquake counts near Langley, BC.'
               if history else 'Reported shaking by distance for the February 2025 Sunshine Coast earthquake. Sechelt sits higher than Vancouver.')
        shared = dict(title=head.title, description=head.description,
                      image='https://coolcode.ca/quakeecho/' + filename, **{'image:alt': alt})
        og = dict(shared, type='website', site_name='CoolCode', locale='en_CA', url=head.url,
                  **{'image:width':'1200', 'image:height':'630', 'image:type':'image/png'})
        twitter = dict(shared, card='summary_large_image')
        tags = [f'<meta {attr}="{prefix}:{key}" content="{escape(value, quote=True)}">'
                for attr, prefix, fields in [('property','og',og), ('name','twitter',twitter)]
                for key, value in fields.items()]
        path.write_text(text.replace('</head>', '\n'.join(tags) + '\n</head>', 1))
