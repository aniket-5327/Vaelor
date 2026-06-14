import re
import sys
from xml.etree import ElementTree as ET

NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
}

def qn(tag):
    pre, local = tag.split(':')
    return f'{{{NS[pre]}}}{local}'

def main(path):
    tree = ET.parse(path)
    root = tree.getroot()
    body = root.find(qn('w:body'))

    out_lines = []
    for elem in body.iter():
        tag = elem.tag
        if tag == qn('w:p'):
            pass

    # Iterate top-level children of body in order
    for child in list(body):
        tag = child.tag
        if tag == qn('w:p'):
            # Determine style
            pPr = child.find(qn('w:pPr'))
            style = None
            numPr = None
            if pPr is not None:
                pStyle = pPr.find(qn('w:pStyle'))
                if pStyle is not None:
                    style = pStyle.get(qn('w:val'))
                numPr = pPr.find(qn('w:numPr'))

            texts = []
            for t in child.iter(qn('w:t')):
                if t.text:
                    texts.append(t.text)
            text = ''.join(texts)

            prefix = ''
            if style and style.lower().startswith('heading'):
                level = re.sub(r'[^0-9]', '', style) or '1'
                prefix = '#' * int(level) + ' '
            elif style and style.lower() in ('title',):
                prefix = '# '
            elif numPr is not None:
                prefix = '- '

            if text.strip() == '' and not prefix:
                out_lines.append('')
            else:
                out_lines.append(prefix + text)
        elif tag == qn('w:tbl'):
            out_lines.append('')
            out_lines.append('[TABLE]')
            for row in child.findall(qn('w:tr')):
                cells = []
                for cell in row.findall(qn('w:tc')):
                    cell_texts = []
                    for t in cell.iter(qn('w:t')):
                        if t.text:
                            cell_texts.append(t.text)
                    cells.append(' '.join(cell_texts).strip())
                out_lines.append(' | '.join(cells))
            out_lines.append('[/TABLE]')
            out_lines.append('')

    result = '\n'.join(out_lines)
    if len(sys.argv) > 2:
        with open(sys.argv[2], 'w', encoding='utf-8') as f:
            f.write(result)
    else:
        sys.stdout.buffer.write(result.encode('utf-8'))

if __name__ == '__main__':
    main(sys.argv[1])
